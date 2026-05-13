export class UpdateScrapeRulesDto {
  enableAntiScraping?: boolean;
  enableIncremental?: boolean;
  maxRetries?: number;
  retryInterval?: number;
  requestDelay?: number;
  userAgent?: string;
  proxyUrl?: string;
}

export class UpdateScrapeTargetDto {
  type?: string;
  url?: string;
  name?: string;
  keywords?: string;
  selectors?: any;
  isActive?: boolean;
}

export class UpdateCompetitorDto {
  name?: string;
  websiteUrl?: string;
  wechatName?: string;
  wechatUrl?: string;
  douyinId?: string;
  douyinName?: string;
  description?: string;
}

export class UpdateTopicDto {
  name?: string;
  description?: string;
  departmentId?: number;
  ownerId?: number;
  status?: string;
  frequency?: string;
  cronExpression?: string;
  scrapeRules?: UpdateScrapeRulesDto;
  targets?: UpdateScrapeTargetDto[];
  competitors?: UpdateCompetitorDto[];
}