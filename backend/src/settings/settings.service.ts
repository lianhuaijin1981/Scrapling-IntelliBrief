import { Injectable, NotFoundException } from '@nestjs/common';
import { DRIZZLE } from '../database/database.module';
import { drizzle } from 'drizzle-orm';
import { systemSettings } from '../database/schema';
import { eq } from 'drizzle-orm';

@Injectable()
export class SettingsService {
  constructor(@Inject(DRIZZLE) private db: drizzle<any, any>) {}

  async findAll() {
    return this.db.select().from(systemSettings);
  }

  async findOne(key: string) {
    const [setting] = await this.db.select().from(systemSettings).where(eq(systemSettings.key, key)).limit(1);
    if (!setting) {
      throw new NotFoundException(`系统设置 ${key} 不存在`);
    }
    return setting;
  }

  async update(key: string, value: string) {
    // 检查设置是否存在
    try {
      await this.findOne(key);
      
      // 更新设置
      const [updatedSetting] = await this.db.update(systemSettings)
        .set({ value, updatedAt: new Date() })
        .where(eq(systemSettings.key, key))
        .returning();
      
      return updatedSetting;
    } catch (error) {
      // 如果设置不存在，创建新的
      const [newSetting] = await this.db.insert(systemSettings).values({
        key,
        value,
      }).returning();
      
      return newSetting;
    }
  }

  async remove(key: string) {
    const [deletedSetting] = await this.db.delete(systemSettings)
      .where(eq(systemSettings.key, key))
      .returning();
      
    if (!deletedSetting) {
      throw new NotFoundException(`系统设置 ${key} 不存在`);
    }
    
    return deletedSetting;
  }

  // 初始化默认设置
  async initializeDefaults() {
    const defaults = [
      { key: 'llm_model_type', value: 'openai', description: '大模型类型（openai, qwen, seed）' },
      { key: 'llm_temperature', value: '0.3', description: '大模型温度参数' },
      { key: 'scraping_max_retries', value: '3', description: '抓取最大重试次数' },
      { key: 'scraping_request_delay', value: '1', description: '抓取请求延迟（秒）' },
      { key: 'data_retention_days', value: '365', description: '数据保留天数' },
      { key: 'notification_enabled', value: 'true', description: '是否启用通知' },
    ];

    for (const setting of defaults) {
      try {
        await this.findOne(setting.key);
        // 如果已存在，不覆盖
      } catch (error) {
        // 如果不存在，创建
        await this.db.insert(systemSettings).values(setting);
      }
    }

    return { message: '默认设置已初始化' };
  }
}