import { Controller, Get, Post, Patch, Delete, Param, Body, ParseUUIDPipe } from '@nestjs/common';
import { DireccionesService } from './direcciones.service.js';
import { CreateDireccionDto } from './dto/create-direccion.dto.js';
import { UpdateDireccionDto } from './dto/update-direccion.dto.js';

// Anidado bajo /clientes/:clienteId/direcciones: una direccion siempre
// pertenece a un cliente, nunca se lista/crea/edita de forma suelta.
@Controller('clientes/:clienteId/direcciones')
export class DireccionesController {
  constructor(private readonly direccionesService: DireccionesService) {}

  @Get()
  listar(@Param('clienteId', ParseUUIDPipe) clienteId: string) {
    return this.direccionesService.listarPorCliente(clienteId);
  }

  @Get(':id')
  obtener(@Param('clienteId', ParseUUIDPipe) clienteId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.direccionesService.obtener(clienteId, id);
  }

  @Post()
  crear(@Param('clienteId', ParseUUIDPipe) clienteId: string, @Body() dto: CreateDireccionDto) {
    return this.direccionesService.crear(clienteId, dto);
  }

  @Patch(':id')
  actualizar(
    @Param('clienteId', ParseUUIDPipe) clienteId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDireccionDto,
  ) {
    return this.direccionesService.actualizar(clienteId, id, dto);
  }

  @Delete(':id')
  eliminar(@Param('clienteId', ParseUUIDPipe) clienteId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.direccionesService.eliminar(clienteId, id);
  }
}
