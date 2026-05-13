import { Controller, Post, Get, Delete, Param, UseGuards } from '@nestjs/common';
import { ScrapingService } from './scraping.service';
import { JwtGuard } from '../auth/guards/jwt.guard';

@Controller('scraping')
@UseGuards(JwtGuard)
export class ScrapingController {
  constructor(private readonly scrapingService: ScrapingService) {}

  @Post('topics/:id/tasks')
  createTask(@Param('id') id: string) {
    return this.scrapingService.createTask(+id);
  }

  @Post('tasks/:id/run')
  runTask(@Param('id') id: string) {
    // 异步执行，不等待结果
    this.scrapingService.runTask(+id).catch(error => {
      console.error(`任务 ${id} 执行失败:`, error);
    });
    
    return { message: `任务 ${id} 已开始执行` };
  }

  @Get('tasks/:id')
  getTaskStatus(@Param('id') id: string) {
    return this.scrapingService.getTaskStatus(+id);
  }

  @Delete('tasks/:id')
  cancelTask(@Param('id') id: string) {
    return this.scrapingService.cancelTask(+id);
  }

  @Get('tasks/:id/results')
  getTaskResults(@Param('id') id: string) {
    return this.scrapingService.getTaskResults(+id);
  }
}