import { Controller, Get, Post, Patch, Delete, Param, Body, ParseUUIDPipe } from '@nestjs/common';
import { EstadosProductoService } from './estados-producto.service.js';
import { CreateEstadoProductoDto } from './dto/create-estado-producto.dto.js';
import { UpdateEstadoProductoDto } from './dto/update-estado-producto.dto.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { Rol } from '../common/enums/rol.enum.js';

@Controller('estados-producto')
export class EstadosProductoController {
  constructor(private readonly estadosService: EstadosProductoService) {}

  @Get()
  listar() {
    return this.estadosService.listar();
  }

  @Get(':id')
  obtener(@Param('id', ParseUUIDPipe) id: string) {
    return this.estadosService.obtenerPorId(id);
  }

  @Post()
  crear(@Body() dto: CreateEstadoProductoDto) {
    return this.estadosService.crear(dto);
  }

  @Patch(':id')
  actualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateEstadoProductoDto) {
    return this.estadosService.actualizar(id, dto);
  }

  // Borrar catalogo se restringe a admin, igual que en productos/categorias.
  @Roles(Rol.ADMIN)
  @Delete(':id')
  eliminar(@Param('id', ParseUUIDPipe) id: string) {
    return this.estadosService.eliminar(id);
  }
}
