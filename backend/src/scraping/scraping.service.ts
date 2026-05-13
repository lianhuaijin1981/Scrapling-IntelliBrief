import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { DRIZZLE } from '../database/database.module';
import { drizzle } from 'drizzle-orm';
import { scrapeTasks, sourceData, topics, scrapeTargets, competitors } from '../database/schema';
import { eq } from 'drizzle-orm';
import { spawn, ChildProcess } from 'child_process';
import { promisify } from 'util';
import { exec } from 'child_process';
import { ConfigService } from '@nestjs/config';

const execAsync = promisify(exec);

@Injectable()
export class ScrapingService {
  private readonly logger = new Logger(ScrapingService.name);
  private activeProcesses: Map<number, ChildProcess> = new Map();

  constructor(
    @Inject(DRIZZLE) private db: drizzle<any, any>,
    private configService: ConfigService,
  ) {}

  async createTask(topicId: number) {
    // 获取主题信息
    const [topic] = await this.db.select().from(topics).where(eq(topics.id, topicId)).limit(1);
    if (!topic) {
      throw new BadRequestException(`主题ID ${topicId} 不存在`);
    }

    // 获取抓取目标和竞品
    const targets = await this.db.select().from(scrapeTargets).where(eq(scrapeTargets.topicId, topicId));
    const competiors = await this.db.select().from(competitors).where(eq(competitors.topicId, topicId));

    // 创建抓取任务
    const tasks = [];

    // 为每个抓取目标创建任务
    for (const target of targets) {
      if (!target.isActive) continue;

      const [task] = await this.db.insert(scrapeTasks).values({
        topicId,
        targetId: target.id,
        status: 'pending',
      }).returning();

      tasks.push(task);
    }

    // 为每个竞品创建任务
    for (const competitor of competiors) {
      const [task] = await this.db.insert(scrapeTasks).values({
        topicId,
        competitorId: competitor.id,
        status: 'pending',
      }).returning();

      tasks.push(task);
    }

    // 更新主题的最后抓取时间
    await this.db.update(topics)
      .set({ lastScrapedAt: new Date(), updatedAt: new Date() })
      .where(eq(topics.id, topicId));

    return tasks;
  }

  async runTask(taskId: number) {
    // 获取任务信息
    const [task] = await this.db.select().from(scrapeTasks).where(eq(scrapeTasks.id, taskId)).limit(1);
    if (!task) {
      throw new BadRequestException(`任务ID ${taskId} 不存在`);
    }

    // 更新任务状态为运行中
    await this.db.update(scrapeTasks)
      .set({ status: 'running', startedAt: new Date() })
      .where(eq(scrapeTasks.id, taskId));

    try {
      // 根据任务类型执行抓取
      if (task.targetId) {
        await this.scrapeTarget(taskId, task.targetId);
      } else if (task.competitorId) {
        await this.scrapeCompetitor(taskId, task.competitorId);
      }

      // 更新任务状态为成功
      await this.db.update(scrapeTasks)
        .set({ status: 'success', completedAt: new Date() })
        .where(eq(scrapeTasks.id, taskId));
    } catch (error) {
      this.logger.error(`任务 ${taskId} 执行失败: ${error.message}`);

      // 更新任务状态为失败
      await this.db.update(scrapeTasks)
        .set({ 
          status: 'failed', 
          completedAt: new Date(),
          errorMessage: error.message,
        })
        .where(eq(scrapeTasks.id, taskId));

      throw error;
    }
  }

  private async scrapeTarget(taskId: number, targetId: number) {
    // 获取抓取目标信息
    const [target] = await this.db.select().from(scrapeTargets).where(eq(scrapeTargets.id, targetId)).limit(1);
    if (!target) {
      throw new Error(`抓取目标ID ${targetId} 不存在`);
    }

    // 获取主题的抓取规则
    const [topic] = await this.db.select().from(topics).where(eq(topics.id, target.topicId)).limit(1);
    
    // 调用Scrapling进行抓取
    const pythonPath = this.configService.get<string>('SCRAPING_PYTHON_PATH', 'python');
    const scriptPath = './src/scraping/scripts/scrape.py';
    
    // 准备参数
    const args = [
      scriptPath,
      '--url', target.url || '',
      '--type', target.type,
      '--keywords', target.keywords || '',
      '--selectors', JSON.stringify(target.selectors || {}),
    ];

    this.logger.log(`开始抓取目标 ${target.name}: ${args.join(' ')}`);

    // 执行Python脚本
    const process = spawn(pythonPath, args);
    this.activeProcesses.set(taskId, process);

    return new Promise<void>((resolve, reject) => {
      let outputData = '';
      let errorData = '';

      process.stdout.on('data', (data) => {
        outputData += data.toString();
        this.logger.debug(`抓取输出: ${data}`);
      });

      process.stderr.on('data', (data) => {
        errorData += data.toString();
        this.logger.error(`抓取错误: ${data}`);
      });

      process.on('close', async (code) => {
        this.activeProcesses.delete(taskId);

        if (code === 0) {
          try {
            // 解析输出数据
            const scrapedData = JSON.parse(outputData);
            
            // 存储抓取的数据
            for (const item of scrapedData) {
              await this.db.insert(sourceData).values({
                topicId: target.topicId,
                taskId,
                sourceUrl: item.url || target.url || '',
                sourceName: target.name,
                sourceType: target.type,
                title: item.title || '',
                content: item.content || '',
                summary: item.summary || '',
                publishedAt: item.publishedAt ? new Date(item.publishedAt) : null,
                metadata: item.metadata || null,
                contentHash: item.contentHash || null,
              });
            }

            // 更新任务的抓取项目数
            await this.db.update(scrapeTasks)
              .set({ itemsScraped: scrapedData.length })
              .where(eq(scrapeTasks.id, taskId));

            resolve();
          } catch (error) {
            reject(new Error(`解析抓取数据失败: ${error.message}`));
          }
        } else {
          reject(new Error(`抓取进程退出，代码: ${code}, 错误: ${errorData}`));
        }
      });

      process.on('error', (error) => {
        this.activeProcesses.delete(taskId);
        reject(new Error(`启动抓取进程失败: ${error.message}`));
      });
    });
  }

  private async scrapeCompetitor(taskId: number, competitorId: number) {
    // 获取竞品信息
    const [competitor] = await this.db.select().from(competitors).where(eq(competitors.id, competitorId)).limit(1);
    if (!competitor) {
      throw new Error(`竞品ID ${competitorId} 不存在`);
    }

    // 获取主题的抓取规则
    const [topic] = await this.db.select().from(topics).where(eq(topics.id, competitor.topicId)).limit(1);
    
    // 调用Scrapling进行抓取
    const pythonPath = this.configService.get<string>('SCRAPING_PYTHON_PATH', 'python');
    const scriptPath = './src/scraping/scripts/scrape_competitor.py';
    
    // 准备参数
    const args = [
      scriptPath,
      '--name', competitor.name,
      '--website-url', competitor.websiteUrl || '',
      '--wechat-name', competitor.wechatName || '',
      '--wechat-url', competitor.wechatUrl || '',
      '--douyin-id', competitor.douyinId || '',
      '--douyin-name', competitor.douyinName || '',
    ];

    this.logger.log(`开始抓取竞品 ${competitor.name}: ${args.join(' ')}`);

    // 执行Python脚本
    const process = spawn(pythonPath, args);
    this.activeProcesses.set(taskId, process);

    return new Promise<void>((resolve, reject) => {
      let outputData = '';
      let errorData = '';

      process.stdout.on('data', (data) => {
        outputData += data.toString();
        this.logger.debug(`抓取输出: ${data}`);
      });

      process.stderr.on('data', (data) => {
        errorData += data.toString();
        this.logger.error(`抓取错误: ${data}`);
      });

      process.on('close', async (code) => {
        this.activeProcesses.delete(taskId);

        if (code === 0) {
          try {
            // 解析输出数据
            const scrapedData = JSON.parse(outputData);
            
            // 存储抓取的数据
            for (const item of scrapedData) {
              await this.db.insert(sourceData).values({
                topicId: competitor.topicId,
                taskId,
                sourceUrl: item.url || '',
                sourceName: `${competitor.name} - ${item.sourceType || 'unknown'}`,
                sourceType: item.sourceType || 'competitor',
                title: item.title || '',
                content: item.content || '',
                summary: item.summary || '',
                publishedAt: item.publishedAt ? new Date(item.publishedAt) : null,
                metadata: item.metadata || null,
                contentHash: item.contentHash || null,
              });
            }

            // 更新任务的抓取项目数
            await this.db.update(scrapeTasks)
              .set({ itemsScraped: scrapedData.length })
              .where(eq(scrapeTasks.id, taskId));

            resolve();
          } catch (error) {
            reject(new Error(`解析抓取数据失败: ${error.message}`));
          }
        } else {
          reject(new Error(`抓取进程退出，代码: ${code}, 错误: ${errorData}`));
        }
      });

      process.on('error', (error) => {
        this.activeProcesses.delete(taskId);
        reject(new Error(`启动抓取进程失败: ${error.message}`));
      });
    });
  }

  async getTaskStatus(taskId: number) {
    const [task] = await this.db.select().from(scrapeTasks).where(eq(scrapeTasks.id, taskId)).limit(1);
    if (!task) {
      throw new BadRequestException(`任务ID ${taskId} 不存在`);
    }

    return task;
  }

  async cancelTask(taskId: number) {
    const process = this.activeProcesses.get(taskId);
    if (process) {
      process.kill();
      this.activeProcesses.delete(taskId);
    }

    await this.db.update(scrapeTasks)
      .set({ status: 'cancelled', completedAt: new Date() })
      .where(eq(scrapeTasks.id, taskId));

    return { message: `任务 ${taskId} 已取消` };
  }

  async getTaskResults(taskId: number) {
    const results = await this.db.select().from(sourceData).where(eq(sourceData.taskId, taskId));
    return results;
  }
}