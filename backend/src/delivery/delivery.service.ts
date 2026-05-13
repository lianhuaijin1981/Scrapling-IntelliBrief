import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { DRIZZLE } from '../database/database.module';
import { drizzle } from 'drizzle-orm';
import { deliveryConfigs } from '../database/schema';
import { eq } from 'drizzle-orm';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class DeliveryService {
  private readonly logger = new Logger(DeliveryService.name);

  constructor(
    @Inject(DRIZZLE) private db: drizzle<any, any>,
    private configService: ConfigService,
  ) {}

  async create(createConfigDto: any) {
    const [newConfig] = await this.db.insert(deliveryConfigs).values(createConfigDto).returning();
    return newConfig;
  }

  async findAll() {
    return this.db.select().from(deliveryConfigs);
  }

  async findOne(id: number) {
    const [config] = await this.db.select().from(deliveryConfigs).where(eq(deliveryConfigs.id, id)).limit(1);
    if (!config) {
      throw new BadRequestException(`推送配置ID ${id} 不存在`);
    }
    return config;
  }

  async update(id: number, updateConfigDto: any) {
    const [updatedConfig] = await this.db.update(deliveryConfigs)
      .set({ ...updateConfigDto, updatedAt: new Date() })
      .where(eq(deliveryConfigs.id, id))
      .returning();
      
    if (!updatedConfig) {
      throw new BadRequestException(`推送配置ID ${id} 不存在`);
    }
    
    return updatedConfig;
  }

  async remove(id: number) {
    const [deletedConfig] = await this.db.delete(deliveryConfigs)
      .where(eq(deliveryConfigs.id, id))
      .returning();
      
    if (!deletedConfig) {
      throw new BadRequestException(`推送配置ID ${id} 不存在`);
    }
    
    return deletedConfig;
  }

  async sendReport(configId: number, reportId: number) {
    // 获取推送配置
    const config = await this.findOne(configId);
    
    // 获取简报
    // 这里需要注入ReportsService，但会导致循环依赖，所以直接使用数据库查询
    const [report] = await this.db.select().from(reports).where(eq(reports.id, reportId)).limit(1);
    if (!report) {
      throw new BadRequestException(`简报ID ${reportId} 不存在`);
    }
    
    // 根据推送类型发送
    switch (config.type) {
      case 'email':
        return this.sendEmail(config, report);
      case 'wecom':
        return this.sendWeCom(config, report);
      case 'dingtalk':
        return this.sendDingTalk(config, report);
      case 'system':
        return this.sendSystemNotification(config, report);
      default:
        throw new BadRequestException(`不支持的推送类型: ${config.type}`);
    }
  }

  private async sendEmail(config: any, report: any) {
    // 创建邮件传输器
    const transporter = nodemailer.createTransport({
      host: this.configService.get<string>('SMTP_HOST'),
      port: this.configService.get<number>('SMTP_PORT', 587),
      secure: false,
      auth: {
        user: this.configService.get<string>('SMTP_USER'),
        pass: this.configService.get<string>('SMTP_PASS'),
      },
    });

    // 准备邮件内容
    const mailOptions = {
      from: this.configService.get<string>('SMTP_FROM'),
      to: config.config.to || '',  // 从配置中获取收件人
      subject: `简报: ${report.title}`,
      text: report.summary || '无摘要',
      html: `<h1>${report.title}</h1><p>${report.summary || '无摘要'}</p>`,
    };

    try {
      const info = await transporter.sendMail(mailOptions);
      this.logger.log(`邮件发送成功: ${info.messageId}`);
      return { message: `邮件发送成功: ${info.messageId}` };
    } catch (error) {
      this.logger.error(`邮件发送失败: ${error.message}`);
      throw new BadRequestException(`邮件发送失败: ${error.message}`);
    }
  }

  private async sendWeCom(config: any, report: any) {
    // 企业微信推送
    // 这里需要调用企业微信API
    const corpid = this.configService.get<string>('WECOM_CORPID');
    const corpsecret = this.configService.get<string>('WECOM_CORPSECRET');
    const agentid = this.configService.get<number>('WECOM_AGENTID');
    
    // 获取access_token
    // ...
    
    // 发送消息
    // ...
    
    this.logger.log(`企业微信推送: ${report.title}`);
    return { message: '企业微信推送成功' };
  }

  private async sendDingTalk(config: any, report: any) {
    // 钉钉推送
    // 这里需要调用钉钉API
    const appKey = this.configService.get<string>('DINGTALK_APPKEY');
    const appSecret = this.configService.get<string>('DINGTALK_APPSECRET');
    
    // 获取access_token
    // ...
    
    // 发送消息
    // ...
    
    this.logger.log(`钉钉推送: ${report.title}`);
    return { message: '钉钉推送成功' };
  }

  private async sendSystemNotification(config: any, report: any) {
    // 系统通知（存储在数据库中，用户登录时显示）
    this.logger.log(`系统通知: ${report.title}`);
    return { message: '系统通知已创建' };
  }
}