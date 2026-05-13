import { Injectable, NotFoundException } from '@nestjs/common';
import { DRIZZLE } from '../database/database.module';
import { drizzle } from 'drizzle-orm';
import { topicCollections, sourceCollections, reportCollections, sourceData, reports } from '../database/schema';
import { eq } from 'drizzle-orm';
import { CreateCollectionDto } from './dto/create-collection.dto';
import { UpdateCollectionDto } from './dto/update-collection.dto';

@Injectable()
export class CollectionsService {
  constructor(@Inject(DRIZZLE) private db: drizzle<any, any>) {}

  async create(createCollectionDto: CreateCollectionDto) {
    const [newCollection] = await this.db.insert(topicCollections).values(createCollectionDto).returning();
    return newCollection;
  }

  async findAll() {
    return this.db.select().from(topicCollections);
  }

  async findOne(id: number) {
    const [collection] = await this.db.select().from(topicCollections).where(eq(topicCollections.id, id)).limit(1);
    if (!collection) {
      throw new NotFoundException(`专题库ID ${id} 不存在`);
    }

    // 获取关联的简报和信源
    const reportRels = await this.db.select().from(reportCollections).where(eq(reportCollections.collectionId, id));
    const sourceRels = await this.db.select().from(sourceCollections).where(eq(sourceCollections.collectionId, id));

    return {
      ...collection,
      reportCount: reportRels.length,
      sourceCount: sourceRels.length,
    };
  }

  async update(id: number, updateCollectionDto: UpdateCollectionDto) {
    const [updatedCollection] = await this.db.update(topicCollections)
      .set({ ...updateCollectionDto, updatedAt: new Date() })
      .where(eq(topicCollections.id, id))
      .returning();
      
    if (!updatedCollection) {
      throw new NotFoundException(`专题库ID ${id} 不存在`);
    }
    
    return updatedCollection;
  }

  async remove(id: number) {
    // 先删除关联数据
    await this.db.delete(reportCollections).where(eq(reportCollections.collectionId, id));
    await this.db.delete(sourceCollections).where(eq(sourceCollections.collectionId, id));
    
    // 删除专题库
    const [deletedCollection] = await this.db.delete(topicCollections)
      .where(eq(topicCollections.id, id))
      .returning();
      
    if (!deletedCollection) {
      throw new NotFoundException(`专题库ID ${id} 不存在`);
    }
    
    return deletedCollection;
  }

  async addReport(collectionId: number, reportId: number) {
    // 检查专题库是否存在
    await this.findOne(collectionId);
    
    // 检查简报是否存在
    const [report] = await this.db.select().from(reports).where(eq(reports.id, reportId)).limit(1);
    if (!report) {
      throw new NotFoundException(`简报ID ${reportId} 不存在`);
    }
    
    // 添加关联
    const [relation] = await this.db.insert(reportCollections).values({
      collectionId,
      reportId,
    }).returning();
    
    return relation;
  }

  async addSource(collectionId: number, sourceId: number) {
    // 检查专题库是否存在
    await this.findOne(collectionId);
    
    // 检查信源是否存在
    const [source] = await this.db.select().from(sourceData).where(eq(sourceData.id, sourceId)).limit(1);
    if (!source) {
      throw new NotFoundException(`信源ID ${sourceId} 不存在`);
    }
    
    // 添加关联
    const [relation] = await this.db.insert(sourceCollections).values({
      collectionId,
      sourceId,
    }).returning();
    
    return relation;
  }

  async removeReport(collectionId: number, reportId: number) {
    const result = await this.db.delete(reportCollections)
      .where(eq(reportCollections.collectionId, collectionId))
      .where(eq(reportCollections.reportId, reportId))
      .returning();
      
    if (result.length === 0) {
      throw new NotFoundException(`专题库ID ${collectionId} 中不存在简报ID ${reportId} 的关联`);
    }
    
    return { message: `已从专题库中移除简报ID ${reportId}` };
  }

  async removeSource(collectionId: number, sourceId: number) {
    const result = await this.db.delete(sourceCollections)
      .where(eq(sourceCollections.collectionId, collectionId))
      .where(eq(sourceCollections.sourceId, sourceId))
      .returning();
      
    if (result.length === 0) {
      throw new NotFoundException(`专题库ID ${collectionId} 中不存在信源ID ${sourceId} 的关联`);
    }
    
    return { message: `已从专题库中移除信源ID ${sourceId}` };
  }

  async export(collectionId: number, format: string) {
    // 获取专题库信息
    const collection = await this.findOne(collectionId);
    
    // 获取关联的简报和信源
    const reportRels = await this.db.select().from(reportCollections).where(eq(reportCollections.collectionId, collectionId));
    const sourceRels = await this.db.select().from(sourceCollections).where(eq(sourceCollections.collectionId, collectionId));
    
    // 获取简报详情
    const reportIds = reportRels.map(rel => rel.reportId);
    const reportsData = reportIds.length > 0 
      ? await this.db.select().from(reports).where(eq(reports.id, reportIds[0])) // 简化，实际需要IN查询
      : [];
    
    // 获取信源详情
    const sourceIds = sourceRels.map(rel => rel.sourceId);
    const sourcesData = sourceIds.length > 0 
      ? await this.db.select().from(sourceData).where(eq(sourceData.id, sourceIds[0])) // 简化，实际需要IN查询
      : [];
    
    // 根据格式导出
    switch (format.toLowerCase()) {
      case 'json':
        return {
          content: JSON.stringify({ collection, reports: reportsData, sources: sourcesData }, null, 2),
          contentType: 'application/json',
          fileName: `collection_${collectionId}.json`,
        };
      case 'csv':
        // 简化，实际需要生成CSV
        return {
          content: 'CSV export not fully implemented yet',
          contentType: 'text/csv',
          fileName: `collection_${collectionId}.csv`,
        };
      default:
        throw new NotFoundException(`不支持的导出格式: ${format}`);
    }
  }
}