import { Controller, Get, Post, Body, Param, Put, Delete, UseGuards } from '@nestjs/common';
import { DeliveryService } from './delivery.service';
import { JwtGuard } from '../auth/guards/jwt.guard';

@Controller('delivery')
@UseGuards(JwtGuard)
export class DeliveryController {
  constructor(private readonly deliveryService: DeliveryService) {}

  @Post()
  create(@Body() createConfigDto: any) {
    return this.deliveryService.create(createConfigDto);
  }

  @Get()
  findAll() {
    return this.deliveryService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.deliveryService.findOne(+id);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() updateConfigDto: any) {
    return this.deliveryService.update(+id, updateConfigDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.deliveryService.remove(+id);
  }

  @Post(':id/send')
  sendReport(@Param('id') id: string, @Body('reportId') reportId: number) {
    return this.deliveryService.sendReport(+id, reportId);
  }

  @Post(':id/notify')
  sendNotification(@Param('id') id: string, @Body('message') message: string) {
    // 这里需要实现发送通知的逻辑
    return { message: `通知已创建` };
  }
}