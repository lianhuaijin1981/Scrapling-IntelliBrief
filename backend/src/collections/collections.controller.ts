import { Controller, Get, Post, Body, Param, Put, Delete, Query, UseGuards } from '@nestjs/common';
import { CollectionsService } from './collections.service';
import { CreateCollectionDto } from './dto/create-collection.dto';
import { UpdateCollectionDto } from './dto/update-collection.dto';
import { JwtGuard } from '../auth/guards/jwt.guard';

@Controller('collections')
@UseGuards(JwtGuard)
export class CollectionsController {
  constructor(private readonly collectionsService: CollectionsService) {}

  @Post()
  create(@Body() createCollectionDto: CreateCollectionDto) {
    return this.collectionsService.create(createCollectionDto);
  }

  @Get()
  findAll() {
    return this.collectionsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.collectionsService.findOne(+id);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() updateCollectionDto: UpdateCollectionDto) {
    return this.collectionsService.update(+id, updateCollectionDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.collectionsService.remove(+id);
  }

  @Post(':id/reports/:reportId')
  addReport(@Param('id') id: string, @Param('reportId') reportId: string) {
    return this.collectionsService.addReport(+id, +reportId);
  }

  @Post(':id/sources/:sourceId')
  addSource(@Param('id') id: string, @Param('sourceId') sourceId: string) {
    return this.collectionsService.addSource(+id, +sourceId);
  }

  @Delete(':id/reports/:reportId')
  removeReport(@Param('id') id: string, @Param('reportId') reportId: string) {
    return this.collectionsService.removeReport(+id, +reportId);
  }

  @Delete(':id/sources/:sourceId')
  removeSource(@Param('id') id: string, @Param('sourceId') sourceId: string) {
    return this.collectionsService.removeSource(+id, +sourceId);
  }

  @Get(':id/export')
  export(@Param('id') id: string, @Query('format') format: string = 'json') {
    return this.collectionsService.export(+id, format);
  }
}