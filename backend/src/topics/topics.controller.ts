import { Controller, Get, Post, Body, Param, Put, Delete, UseGuards } from '@nestjs/common';
import { TopicsService } from './topics.service';
import { CreateTopicDto } from './dto/create-topic.dto';
import { UpdateTopicDto } from './dto/update-topic.dto';
import { JwtGuard } from '../auth/guards/jwt.guard';

@Controller('topics')
@UseGuards(JwtGuard)
export class TopicsController {
  constructor(private readonly topicsService: TopicsService) {}

  @Get()
  findAll() {
    return this.topicsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.topicsService.findOne(+id);
  }

  @Post()
  create(@Body() createTopicDto: CreateTopicDto) {
    return this.topicsService.create(createTopicDto);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() updateTopicDto: UpdateTopicDto) {
    return this.topicsService.update(+id, updateTopicDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.topicsService.remove(+id);
  }

  @Put(':id/start')
  startScraping(@Param('id') id: string) {
    return this.topicsService.updateStatus(+id, 'active');
  }

  @Put(':id/stop')
  stopScraping(@Param('id') id: string) {
    return this.topicsService.updateStatus(+id, 'stopped');
  }

  @Put(':id/pause')
  pauseScraping(@Param('id') id: string) {
    return this.topicsService.updateStatus(+id, 'paused');
  }
}