import { integer, pgTable, serial, text, timestamp, varchar, boolean, json, decimal } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// 用户表
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  password: varchar('password', { length: 255 }).notNull(),
  name: varchar('name', { length: 100 }).notNull(),
  role: varchar('role', { length: 50 }).notNull().default('user'), // admin, user, viewer
  departmentId: integer('department_id').references(() => departments.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 部门表
export const departments = pgTable('departments', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull().unique(),
  description: text('description'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 主题表
export const topics = pgTable('topics', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  description: text('description'),
  departmentId: integer('department_id').references(() => departments.id),
  ownerId: integer('owner_id').references(() => users.id),
  status: varchar('status', { length: 50 }).notNull().default('active'), // active, paused, stopped
  frequency: varchar('frequency', { length: 50 }).notNull().default('daily'), // realtime, daily, weekly, monthly
  cronExpression: varchar('cron_expression', { length: 255 }),
  lastScrapedAt: timestamp('last_scraped_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 抓取规则表
export const scrapeRules = pgTable('scrape_rules', {
  id: serial('id').primaryKey(),
  topicId: integer('topic_id').references(() => topics.id).notNull(),
  enableAntiScraping: boolean('enable_anti_scraping').default(false),
  enableIncremental: boolean('enable_incremental').default(true),
  maxRetries: integer('max_retries').default(3),
  retryInterval: integer('retry_interval').default(60), // seconds
  requestDelay: integer('request_delay').default(1), // seconds
  userAgent: varchar('user_agent', { length: 255 }),
  proxyUrl: varchar('proxy_url', { length: 255 }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 抓取目标表（产业资讯网站）
export const scrapeTargets = pgTable('scrape_targets', {
  id: serial('id').primaryKey(),
  topicId: integer('topic_id').references(() => topics.id).notNull(),
  type: varchar('type', { length: 50 }).notNull(), // industry_news, competitor_website, competitor_wechat, competitor_douyin
  url: text('url'),
  name: varchar('name', { length: 255 }).notNull(),
  keywords: text('keywords'), // comma-separated keywords
  selectors: json('selectors'), // JSON object for CSS selectors
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 竞品表
export const competitors = pgTable('competitors', {
  id: serial('id').primaryKey(),
  topicId: integer('topic_id').references(() => topics.id).notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  websiteUrl: text('website_url'),
  wechatName: varchar('wechat_name', { length: 255 }),
  wechatUrl: text('wechat_url'),
  douyinId: varchar('douyin_id', { length: 255 }),
  douyinName: varchar('douyin_name', { length: 255 }),
  description: text('description'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 抓取任务表
export const scrapeTasks = pgTable('scrape_tasks', {
  id: serial('id').primaryKey(),
  topicId: integer('topic_id').references(() => topics.id).notNull(),
  targetId: integer('target_id').references(() => scrapeTargets.id),
  competitorId: integer('competitor_id').references(() => competitors.id),
  status: varchar('status', { length: 50 }).notNull().default('pending'), // pending, running, success, failed
  startedAt: timestamp('started_at'),
  completedAt: timestamp('completed_at'),
  errorMessage: text('error_message'),
  itemsScraped: integer('items_scraped').default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 原始信源表
export const sourceData = pgTable('source_data', {
  id: serial('id').primaryKey(),
  topicId: integer('topic_id').references(() => topics.id).notNull(),
  taskId: integer('task_id').references(() => scrapeTasks.id),
  sourceUrl: text('source_url').notNull(),
  sourceName: varchar('source_name', { length: 255 }).notNull(),
  sourceType: varchar('source_type', { length: 50 }).notNull(), // industry_news, competitor_website, competitor_wechat, competitor_douyin
  title: varchar('title', { length: 500 }).notNull(),
  content: text('content').notNull(),
  summary: text('summary'),
  publishedAt: timestamp('published_at'),
  scrapedAt: timestamp('scraped_at').defaultNow().notNull(),
  metadata: json('metadata'), // JSON for additional data
  contentHash: varchar('content_hash', { length: 255 }),
  isProcessed: boolean('is_processed').default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 专题库表
export const topicCollections = pgTable('topic_collections', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  description: text('description'),
  departmentId: integer('department_id').references(() => departments.id),
  ownerId: integer('owner_id').references(() => users.id),
  infoTypes: json('info_types'), // JSON array of info types
  retentionDays: integer('retention_days').default(365),
  autoArchive: boolean('auto_archive').default(false),
  allowCrossTopic: boolean('allow_cross_topic').default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 简报表
export const reports = pgTable('reports', {
  id: serial('id').primaryKey(),
  topicId: integer('topic_id').references(() => topics.id).notNull(),
  title: varchar('title', { length: 255 }).notNull(),
  summary: text('summary'),
  content: json('content'), // JSON structure for report content
  format: varchar('format', { length: 50 }).notNull().default('detailed'), // concise, detailed
  status: varchar('status', { length: 50 }).notNull().default('draft'), // draft, published, archived
  generatedBy: varchar('generated_by', { length: 50 }).notNull(), // ai, human
  createdById: integer('created_by_id').references(() => users.id),
  publishedAt: timestamp('published_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 简报专题库关联表
export const reportCollections = pgTable('report_collections', {
  id: serial('id').primaryKey(),
  reportId: integer('report_id').references(() => reports.id).notNull(),
  collectionId: integer('collection_id').references(() => topicCollections.id).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 信源专题库关联表
export const sourceCollections = pgTable('source_collections', {
  id: serial('id').primaryKey(),
  sourceId: integer('source_id').references(() => sourceData.id).notNull(),
  collectionId: integer('collection_id').references(() => topicCollections.id).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 推送配置表
export const deliveryConfigs = pgTable('delivery_configs', {
  id: serial('id').primaryKey(),
  topicId: integer('topic_id').references(() => topics.id),
  reportId: integer('report_id').references(() => reports.id),
  type: varchar('type', { length: 50 }).notNull(), // email, wecom, dingtalk, system
  config: json('config').notNull(), // JSON for delivery config
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 系统配置表
export const systemSettings = pgTable('system_settings', {
  id: serial('id').primaryKey(),
  key: varchar('key', { length: 255 }).notNull().unique(),
  value: text('value'),
  description: text('description'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 关系定义
export const usersRelations = relations(users, ({ one, many }) => ({
  department: one(departments, {
    fields: [users.departmentId],
    references: [departments.id],
  }),
  ownedTopics: many(topics),
}));

export const departmentsRelations = relations(departments, ({ many }) => ({
  users: many(users),
  topics: many(topics),
  collections: many(topicCollections),
}));

export const topicsRelations = relations(topics, ({ one, many }) => ({
  department: one(departments, {
    fields: [topics.departmentId],
    references: [departments.id],
  }),
  owner: one(users, {
    fields: [topics.ownerId],
    references: [users.id],
  }),
  scrapeRules: one(scrapeRules),
  targets: many(scrapeTargets),
  competitors: many(competitors),
  tasks: many(scrapeTasks),
  sourceData: many(sourceData),
  reports: many(reports),
  deliveryConfigs: many(deliveryConfigs),
}));

export const scrapeRulesRelations = relations(scrapeRules, ({ one }) => ({
  topic: one(topics, {
    fields: [scrapeRules.topicId],
    references: [topics.id],
  }),
}));

export const scrapeTargetsRelations = relations(scrapeTargets, ({ one, many }) => ({
  topic: one(topics, {
    fields: [scrapeTargets.topicId],
    references: [topics.id],
  }),
  tasks: many(scrapeTasks),
}));

export const competitorsRelations = relations(competitors, ({ one, many }) => ({
  topic: one(topics, {
    fields: [competitors.topicId],
    references: [topics.id],
  }),
  tasks: many(scrapeTasks),
}));

export const scrapeTasksRelations = relations(scrapeTasks, ({ one, many }) => ({
  topic: one(topics, {
    fields: [scrapeTasks.topicId],
    references: [topics.id],
  }),
  target: one(scrapeTargets, {
    fields: [scrapeTasks.targetId],
    references: [scrapeTargets.id],
  }),
  competitor: one(competitors, {
    fields: [scrapeTasks.competitorId],
    references: [competitors.id],
  }),
  sourceData: many(sourceData),
}));

export const sourceDataRelations = relations(sourceData, ({ one, many }) => ({
  topic: one(topics, {
    fields: [sourceData.topicId],
    references: [topics.id],
  }),
  task: one(scrapeTasks, {
    fields: [sourceData.taskId],
    references: [scrapeTasks.id],
  }),
  collections: many(sourceCollections),
}));

export const topicCollectionsRelations = relations(topicCollections, ({ one, many }) => ({
  department: one(departments, {
    fields: [topicCollections.departmentId],
    references: [departments.id],
  }),
  owner: one(users, {
    fields: [topicCollections.ownerId],
    references: [users.id],
  }),
  reportCollections: many(reportCollections),
  sourceCollections: many(sourceCollections),
}));

export const reportsRelations = relations(reports, ({ one, many }) => ({
  topic: one(topics, {
    fields: [reports.topicId],
    references: [topics.id],
  }),
  createdBy: one(users, {
    fields: [reports.createdById],
    references: [users.id],
  }),
  collections: many(reportCollections),
  deliveryConfigs: many(deliveryConfigs),
}));

export const reportCollectionsRelations = relations(reportCollections, ({ one }) => ({
  report: one(reports, {
    fields: [reportCollections.reportId],
    references: [reports.id],
  }),
  collection: one(topicCollections, {
    fields: [reportCollections.collectionId],
    references: [topicCollections.id],
  }),
}));

export const sourceCollectionsRelations = relations(sourceCollections, ({ one }) => ({
  source: one(sourceData, {
    fields: [sourceCollections.sourceId],
    references: [sourceData.id],
  }),
  collection: one(topicCollections, {
    fields: [sourceCollections.collectionId],
    references: [topicCollections.id],
  }),
}));

export const deliveryConfigsRelations = relations(deliveryConfigs, ({ one }) => ({
  topic: one(topics, {
    fields: [deliveryConfigs.topicId],
    references: [topics.id],
  }),
  report: one(reports, {
    fields: [deliveryConfigs.reportId],
    references: [reports.id],
  }),
}));