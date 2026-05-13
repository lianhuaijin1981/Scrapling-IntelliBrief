import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { DRIZZLE } from '../database/database.module';
import { drizzle } from 'drizzle-orm';
import { reports, sourceData, topics, reportCollections, sourceCollections, topicCollections } from '../database/schema';
import { eq } from 'drizzle-orm';
import { ConfigService } from '@nestjs/config';
import { createClient } from '@libsql/client';

@Injectable()
export class ReportsService {
  private readonly logger = new Logger(ReportsService.name);

  constructor(
    @Inject(DRIZZLE) private db: drizzle<any, any>,
    private configService: ConfigService,
  ) {}

  async generateReport(topicId: number) {
    // 获取主题信息
    const [topic] = await this.db.select().from(topics).where(eq(topics.id, topicId)).limit(1);
    if (!topic) {
      throw new BadRequestException(`主题ID ${topicId} 不存在`);
    }

    // 获取原始信源数据
    const sources = await this.db.select().from(sourceData).where(eq(sourceData.topicId, topicId));
    
    if (sources.length === 0) {
      throw new BadRequestException(`主题ID ${topicId} 没有可使用的信源数据`);
    }

    // 使用大模型生成简报
    const reportContent = await this.generateReportWithLLM(topic, sources);

    // 创建简报
    const [newReport] = await this.db.insert(reports).values({
      topicId,
      title: `${topic.name} - 简报 ${new Date().toISOString().split('T')[0]}`,
      summary: reportContent.summary || '',
      content: reportContent,
      format: 'detailed',
      status: 'published',
      generatedBy: 'ai',
      publishedAt: new Date(),
      createdById: topic.ownerId,
    }).returning();

    return newReport;
  }

  private async generateReportWithLLM(topic: any, sources: any[]) {
    // 准备提示词
    const prompt = this.buildReportPrompt(topic, sources);

    // 根据配置选择大模型
    const modelType = this.configService.get<string>('LLM_MODEL_TYPE', 'openai');
    
    let llmResponse;
    switch (modelType) {
      case 'openai':
        llmResponse = await this.callOpenAI(prompt);
        break;
      case 'qwen':
        llmResponse = await this.callQWen(prompt);
        break;
      case 'seed':
        llmResponse = await this.callSeed(prompt);
        break;
      default:
        llmResponse = await this.callOpenAI(prompt);
    }

    // 解析大模型响应，生成结构化简报
    return this.parseLLMResponse(llmResponse, sources);
  }

  private buildReportPrompt(topic: any, sources: any[]) {
    // 构建简报生成提示词
    let prompt = `你是一个专业的情报分析助手。请根据以下情报数据，生成一份结构化的简报。

主题：${topic.name}
描述：${topic.description || '无'}

情报数据：\n`;

    // 添加情报数据（限制数量，避免超出token限制）
    const maxSources = 20;
    for (let i = 0; i < Math.min(sources.length, maxSources); i++) {
      const source = sources[i];
      prompt += `\n[信源${i+1}] ${source.sourceName} (${source.sourceType})
标题：${source.title}
内容：${source.content.substring(0, 500)}...
---`;
    }

    prompt += `\n\n请生成一份结构化的简报，包含以下部分（使用JSON格式）：
1. summary: 简报摘要（200字以内）
2. industryTrends: 行业趋势分析
3. competitorAnalysis: 竞品分析
4. opportunities: 市场机会
5. threats: 潜在威胁
6. recommendations: 应对建议

请严格按照JSON格式输出，确保可以正确解析。`;

    return prompt;
  }

  private async callOpenAI(prompt: string) {
    const apiKey = this.configService.get<string>('OPENAI_API_KEY');
    const apiBase = this.configService.get<string>('OPENAI_API_BASE', 'https://api.openai.com/v1');
    const model = this.configService.get<string>('OPENAI_MODEL', 'gpt-4');

    try {
      const response = await fetch(`${apiBase}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: '你是一个专业的情报分析助手，擅长从大量信息中提取关键信息，并生成结构化的简报。' },
            { role: 'user', content: prompt },
          ],
          temperature: 0.3,
        }),
      });

      if (!response.ok) {
        throw new Error(`OpenAI API 调用失败: ${response.statusText}`);
      }

      const data = await response.json();
      return data.choices[0].message.content;
    } catch (error) {
      this.logger.error(`OpenAI API 调用失败: ${error.message}`);
      throw error;
    }
  }

  private async callQWen(prompt: string) {
    const apiKey = this.configService.get<string>('QWEN_API_KEY');
    const apiBase = this.configService.get<string>('QWEN_API_BASE', 'https://dashscope.aliyuncs.com/api/v1');

    try {
      const response = await fetch(`${apiBase}/services/aigc/text-generation/generation`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'qwen-max',
          input: {
            messages: [
              { role: 'system', content: '你是一个专业的情报分析助手' },
              { role: 'user', content: prompt },
            ],
          },
          parameters: {
            temperature: 0.3,
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`通义千问 API 调用失败: ${response.statusText}`);
      }

      const data = await response.json();
      return data.output.text;
    } catch (error) {
      this.logger.error(`通义千问 API 调用失败: ${error.message}`);
      throw error;
    }
  }

  private async callSeed(prompt: string) {
    const apiKey = this.configService.get<string>('SEED_API_KEY');
    const apiBase = this.configService.get<string>('SEED_API_BASE', 'https://api.bytedance.com/seed/v1');

    try {
      const response = await fetch(`${apiBase}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'seed-llm',
          messages: [
            { role: 'system', content: '你是一个专业的情报分析助手' },
            { role: 'user', content: prompt },
          ],
          temperature: 0.3,
        }),
      });

      if (!response.ok) {
        throw new Error(`字节跳动 Seed API 调用失败: ${response.statusText}`);
      }

      const data = await response.json();
      return data.choices[0].message.content;
    } catch (error) {
      this.logger.error(`字节跳动 Seed API 调用失败: ${error.message}`);
      throw error;
    }
  }

  private parseLLMResponse(llmResponse: string, sources: any[]) {
    try {
      // 尝试解析JSON
      // 首先，尝试提取JSON部分（大模型可能返回额外的文本）
      const jsonMatch = llmResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const jsonStr = jsonMatch[0];
        const reportContent = JSON.parse(jsonStr);
        
        // 添加元数据和信源引用
        reportContent.metadata = {
          sourceCount: sources.length,
          generatedAt: new Date().toISOString(),
          model: this.configService.get<string>('LLM_MODEL_TYPE', 'openai'),
        };
        
        reportContent.sources = sources.map(s => ({
          id: s.id,
          title: s.title,
          sourceName: s.sourceName,
          sourceType: s.sourceType,
          url: s.sourceUrl,
        }));
        
        return reportContent;
      } else {
        // 如果不是有效的JSON，返回原始文本
        return {
          summary: llmResponse.substring(0, 500),
          rawContent: llmResponse,
          metadata: {
            sourceCount: sources.length,
            generatedAt: new Date().toISOString(),
            model: this.configService.get<string>('LLM_MODEL_TYPE', 'openai'),
            parseError: 'Failed to parse JSON from LLM response',
          },
          sources: sources.map(s => ({
            id: s.id,
            title: s.title,
            sourceName: s.sourceName,
            sourceType: s.sourceType,
            url: s.sourceUrl,
          })),
        };
      }
    } catch (error) {
      this.logger.error(`解析大模型响应失败: ${error.message}`);
      // 返回原始文本
      return {
        summary: llmResponse.substring(0, 500),
        rawContent: llmResponse,
        metadata: {
          sourceCount: sources.length,
          generatedAt: new Date().toISOString(),
          model: this.configService.get<string>('LLM_MODEL_TYPE', 'openai'),
          parseError: error.message,
        },
        sources: sources.map(s => ({
          id: s.id,
          title: s.title,
          sourceName: s.sourceName,
          sourceType: s.sourceType,
          url: s.sourceUrl,
        })),
      };
    }
  }

  async findAll() {
    return this.db.select().from(reports);
  }

  async findOne(id: number) {
    const [report] = await this.db.select().from(reports).where(eq(reports.id, id)).limit(1);
    if (!report) {
      throw new BadRequestException(`简报ID ${id} 不存在`);
    }

    // 获取关联的专题库
    const collections = await this.db.select()
      .from(reportCollections)
      .leftJoin(topicCollections, eq(reportCollections.collectionId, topicCollections.id))
      .where(eq(reportCollections.reportId, id));

    return {
      ...report,
      collections: collections.map(c => c.topic_collections),
    };
  }

  async update(id: number, updateReportDto: any) {
    const [updatedReport] = await this.db.update(reports)
      .set({ ...updateReportDto, updatedAt: new Date() })
      .where(eq(reports.id, id))
      .returning();
      
    if (!updatedReport) {
      throw new BadRequestException(`简报ID ${id} 不存在`);
    }
    
    return updatedReport;
  }

  async remove(id: number) {
    // 先删除关联数据
    await this.db.delete(reportCollections).where(eq(reportCollections.reportId, id));
    
    // 删除简报
    const [deletedReport] = await this.db.delete(reports)
      .where(eq(reports.id, id))
      .returning();
      
    if (!deletedReport) {
      throw new BadRequestException(`简报ID ${id} 不存在`);
    }
    
    return deletedReport;
  }

  async export(reportId: number, format: string) {
    // 获取简报
    const report = await this.findOne(reportId);
    
    // 根据格式导出
    switch (format.toLowerCase()) {
      case 'json':
        return {
          content: JSON.stringify(report, null, 2),
          contentType: 'application/json',
          fileName: `report_${reportId}.json`,
        };
      case 'text':
      case 'txt':
        return {
          content: this.convertReportToText(report),
          contentType: 'text/plain',
          fileName: `report_${reportId}.txt`,
        };
      case 'html':
        return {
          content: this.convertReportToHTML(report),
          contentType: 'text/html',
          fileName: `report_${reportId}.html`,
        };
      default:
        throw new BadRequestException(`不支持的导出格式: ${format}`);
    }
  }

  private convertReportToText(report: any) {
    let text = `# ${report.title}\n\n`;
    text += `生成时间: ${new Date(report.publishedAt).toLocaleString()}\n\n`;
    text += `## 摘要\n${report.summary}\n\n`;
    
    const content = typeof report.content === 'string' ? JSON.parse(report.content) : report.content;
    
    if (content.industryTrends) {
      text += `## 行业趋势\n${content.industryTrends}\n\n`;
    }
    
    if (content.competitorAnalysis) {
      text += `## 竞品分析\n${content.competitorAnalysis}\n\n`;
    }
    
    if (content.opportunities) {
      text += `## 市场机会\n${content.opportunities}\n\n`;
    }
    
    if (content.threats) {
      text += `## 潜在威胁\n${content.threats}\n\n`;
    }
    
    if (content.recommendations) {
      text += `## 应对建议\n${content.recommendations}\n\n`;
    }
    
    return text;
  }

  private convertReportToHTML(report: any) {
    let html = `<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>${report.title}</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 40px; line-height: 1.6; }
        h1 { color: #2ECB71; }
        h2 { color: #1A936F; border-bottom: 1px solid #E6F7EF; padding-bottom: 5px; }
        .metadata { color: #86909C; font-size: 14px; }
    </style>
</head>
<body>
    <h1>${report.title}</h1>
    <div class="metadata">生成时间: ${new Date(report.publishedAt).toLocaleString()}</div>
    <h2>摘要</h2>
    <p>${report.summary}</p>`;
    
    const content = typeof report.content === 'string' ? JSON.parse(report.content) : report.content;
    
    if (content.industryTrends) {
      html += `<h2>行业趋势</h2><p>${content.industryTrends}</p>`;
    }
    
    if (content.competitorAnalysis) {
      html += `<h2>竞品分析</h2><p>${content.competitorAnalysis}</p>`;
    }
    
    if (content.opportunities) {
      html += `<h2>市场机会</h2><p>${content.opportunities}</p>`;
    }
    
    if (content.threats) {
      html += `<h2>潜在威胁</h2><p>${content.threats}</p>`;
    }
    
    if (content.recommendations) {
      html += `<h2>应对建议</h2><p>${content.recommendations}</p>`;
    }
    
    html += `</body></html>`;
    
    return html;
  }
}