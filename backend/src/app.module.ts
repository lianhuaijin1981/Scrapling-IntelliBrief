import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { DepartmentsModule } from './departments/departments.module';
import { TopicsModule } from './topics/topics.module';
import { ScrapingModule } from './scraping/scraping.module';
import { ReportsModule } from './reports/reports.module';
import { CollectionsModule } from './collections/collections.module';
import { DeliveryModule } from './delivery/delivery.module';
import { SettingsModule } from './settings/settings.module';

@Module({
  imports: [AuthModule, UsersModule, DepartmentsModule, TopicsModule, ScrapingModule, ReportsModule, CollectionsModule, DeliveryModule, SettingsModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
