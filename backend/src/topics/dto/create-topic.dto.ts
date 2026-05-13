export class CreateScrapeRulesDto {
  enableAntiScraping?: boolean;
  enableIncremental?: boolean;
  maxRetries?: number;
  retryInterval?: number;
  requestDelay?: number;
  userAgent?: string;
  proxyUrl?: string;
}

export class CreateScrapeTargetDto {
  type: string;
  url?: string;
  name: string;
  keywords?: string;
  selectors?: any;
  isActive?: boolean;
}

export class CreateCompetitorDto {
  name: string;
  websiteUrl?: string;
  wechatName?: string;
  wechatUrl?: string;
  douyinId?: string;
  douyinName?: string;
  description?: string;
}

export class CreateTopicDto {
  name: string;
  description?: string;
  departmentId?: number;
  ownerId?: number;
  status?: string;
  frequency?: string;
  cronExpression?: string;
  scrapeRules?: CreateScrapeRulesDto;
  targets?: CreateScrapeTargetDto[];
  competitors?: CreateCompetitorDto[];
}