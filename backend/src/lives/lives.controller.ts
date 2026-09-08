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

  // Antes de ':id': si no, Nest intentaria resolver "activo" como el
  // parametro :id (y ParseUUIDPipe lo rechazaria con 400 en vez de llegar
  // aqui).
  @Get('activo')
  obtenerActivo() {
    return this.livesService.obtenerActivo();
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

  @Patch(':id/iniciar')
  iniciar(@Param('id', ParseUUIDPipe) id: string) {
    return this.livesService.iniciar(id);
  }

  @Patch(':id/finalizar')
  finalizar(@Param('id', ParseUUIDPipe) id: string) {
    return this.livesService.finalizar(id);
  }
}
