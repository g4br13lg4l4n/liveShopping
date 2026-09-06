import { Controller, Get, Post, Patch, Param, Body, ParseUUIDPipe } from '@nestjs/common';
import { LivesService } from './lives.service.js';
import { CreateLiveDto } from './dto/create-live.dto.js';
import { UpdateLiveDto } from './dto/update-live.dto.js';

@Controller('lives')
export class LivesController {
  constructor(private readonly livesService: LivesService) {}

  @Get()
  listar() {
    return this.livesService.listar();
  }

  @Get(':id')
  async obtener(@Param('id', ParseUUIDPipe) id: string) {
    const { live, kpis } = await this.livesService.obtenerConKpis(id);
    return { ...live, kpis };
  }

  @Post()
  crear(@Body() dto: CreateLiveDto) {
    return this.livesService.crear(dto);
  }

  @Patch(':id')
  actualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateLiveDto) {
    return this.livesService.actualizar(id, dto);
  }
}
