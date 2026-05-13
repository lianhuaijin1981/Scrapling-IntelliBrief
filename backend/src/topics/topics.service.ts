import { Injectable, NotFoundException } from '@nestjs/common';
import { DRIZZLE } from '../database/database.module';
import { drizzle } from 'drizzle-orm';
import { topics, scrapeRules, scrapeTargets, competitors } from '../database/schema';
import { eq } from 'drizzle-orm';
import { CreateTopicDto } from './dto/create-topic.dto';
import { UpdateTopicDto } from './dto/update-topic.dto';

@Injectable()
export class TopicsService {
  constructor(@Inject(DRIZZLE) private db: drizzle<any, any>) {}

  async findAll() {
    return this.db.select().from(topics);
  }

  async findOne(id: number) {
    const [topic] = await this.db.select().from(topics).where(eq(topics.id, id)).limit(1);
    if (!topic) {
      throw new NotFoundException(`主题ID ${id} 不存在`);
    }
    
    // 获取关联数据
    const scrapeRulesData = await this.db.select().from(scrapeRules).where(eq(scrapeRules.topicId, id)).limit(1);
    const scrapeTargetsData = await this.db.select().from(scrapeTargets).where(eq(scrapeTargets.topicId, id));
    const competitorsData = await this.db.select().from(competitors).where(eq(competitors.topicId, id));
    
    return {
      ...topic,
      scrapeRules: scrapeRulesData[0] || null,
      targets: scrapeTargetsData,
      competitors: competitorsData,
    };
  }

  async create(createTopicDto: CreateTopicDto) {
    const { scrapeRules: rules, targets, competitors: competiors, ...topicData } = createTopicDto;
    
    // 创建主题
    const [newTopic] = await this.db.insert(topics).values(topicData).returning();
    
    // 创建抓取规则
    if (rules) {
      await this.db.insert(scrapeRules).values({
        ...rules,
        topicId: newTopic.id,
      });
    }
    
    // 创建抓取目标
    if (targets && targets.length > 0) {
      await this.db.insert(scrapeTargets).values(
        targets.map(target => ({ ...target, topicId: newTopic.id }))
      );
    }
    
    // 创建竞品
    if (competiors && competiors.length > 0) {
      await this.db.insert(competitors).values(
        competiors.map(competitor => ({ ...competitor, topicId: newTopic.id }))
      );
    }
    
    return this.findOne(newTopic.id);
  }

  async update(id: number, updateTopicDto: UpdateTopicDto) {
    const { scrapeRules: rules, targets, competitors: competiors, ...topicData } = updateTopicDto;
    
    // 更新主题
    const [updatedTopic] = await this.db.update(topics)
      .set({ ...topicData, updatedAt: new Date() })
      .where(eq(topics.id, id))
      .returning();
      
    if (!updatedTopic) {
      throw new NotFoundException(`主题ID ${id} 不存在`);
    }
    
    // 更新抓取规则
    if (rules) {
      const [existingRules] = await this.db.select().from(scrapeRules).where(eq(scrapeRules.topicId, id)).limit(1);
      if (existingRules) {
        await this.db.update(scrapeRules)
          .set({ ...rules, updatedAt: new Date() })
          .where(eq(scrapeRules.topicId, id));
      } else {
        await this.db.insert(scrapeRules).values({
          ...rules,
          topicId: id,
        });
      }
    }
    
    // 更新抓取目标（先删除再插入）
    if (targets) {
      await this.db.delete(scrapeTargets).where(eq(scrapeTargets.topicId, id));
      if (targets.length > 0) {
        await this.db.insert(scrapeTargets).values(
          targets.map(target => ({ ...target, topicId: id }))
        );
      }
    }
    
    // 更新竞品（先删除再插入）
    if (competiors) {
      await this.db.delete(competitors).where(eq(competitors.topicId, id));
      if (competiors.length > 0) {
        await this.db.insert(competitors).values(
          competiors.map(competitor => ({ ...competitor, topicId: id }))
        );
      }
    }
    
    return this.findOne(id);
  }

  async remove(id: number) {
    // 先删除关联数据
    await this.db.delete(scrapeRules).where(eq(scrapeRules.topicId, id));
    await this.db.delete(scrapeTargets).where(eq(scrapeTargets.topicId, id));
    await this.db.delete(competitors).where(eq(competitors.topicId, id));
    
    // 删除主题
    const [deletedTopic] = await this.db.delete(topics)
      .where(eq(topics.id, id))
      .returning();
      
    if (!deletedTopic) {
      throw new NotFoundException(`主题ID ${id} 不存在`);
    }
    
    return deletedTopic;
  }

  async updateStatus(id: number, status: string) {
    const [updatedTopic] = await this.db.update(topics)
      .set({ status, updatedAt: new Date() })
      .where(eq(topics.id, id))
      .returning();
      
    if (!updatedTopic) {
      throw new NotFoundException(`主题ID ${id} 不存在`);
    }
    
    return updatedTopic;
  }
}