import { Controller, Get, Post, Body, Param, Put, Delete, Query, UseGuards, Req } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { JwtGuard } from '../auth/guards/jwt.guard';

@Controller('reports')
@UseGuards(JwtGuard)
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Post('topics/:id/generate')
  generateReport(@Param('id') id: string, @Req() req) {
    return this.reportsService.generateReport(+id);
  }

  @Get()
  findAll() {
    return this.reportsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.reportsService.findOne(+id);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() updateReportDto: any) {
    return this.reportsService.update(+id, updateReportDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.reportsService.remove(+id);
  }

  @Get(':id/export')
  exportReport(@Param('id') id: string, @Query('format') format: string = 'json') {
    return this.reportsService.export(+id, format);
  }
}