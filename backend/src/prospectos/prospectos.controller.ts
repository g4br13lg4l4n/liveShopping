import { Controller, Get, Post, Patch, Delete, Param, Body, Query, ParseUUIDPipe } from '@nestjs/common';
import { ProspectosService } from './prospectos.service.js';
import { CreateProspectoDto } from './dto/create-prospecto.dto.js';
import { UpdateProspectoDto } from './dto/update-prospecto.dto.js';
import { CambiarEstadoProspectoDto } from './dto/cambiar-estado-prospecto.dto.js';
import { ComprarProspectoDto } from './dto/comprar-prospecto.dto.js';
import { ImportarProspectosDto } from './dto/importar-prospectos.dto.js';
import { EstadoProspecto } from './enums/estado-prospecto.enum.js';
import { FuenteProspecto } from './enums/fuente-prospecto.enum.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { Rol } from '../common/enums/rol.enum.js';

@Controller('prospectos')
export class ProspectosController {
  constructor(private readonly prospectosService: ProspectosService) {}

  @Get()
  async listar(@Query('estado') estado?: EstadoProspecto, @Query('fuente') fuente?: FuenteProspecto) {
    const prospectos = await this.prospectosService.listar({ estado, fuente });
    // La evaluacion financiera viaja calculada, nunca guardada.
    return prospectos.map((p) => ({ ...p, evaluacion: this.prospectosService.evaluar(p) }));
  }

  @Get(':id')
  async obtener(@Param('id', ParseUUIDPipe) id: string) {
    const prospecto = await this.prospectosService.obtenerPorId(id);
    return { ...prospecto, evaluacion: this.prospectosService.evaluar(prospecto) };
  }

  @Post()
  crear(@Body() dto: CreateProspectoDto) {
    return this.prospectosService.crear(dto);
  }

  @Post('importar')
  importar(@Body() dto: ImportarProspectosDto) {
    return this.prospectosService.importar(dto);
  }

  @Patch(':id')
  actualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateProspectoDto) {
    return this.prospectosService.actualizar(id, dto);
  }

  @Patch(':id/estado')
  cambiarEstado(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CambiarEstadoProspectoDto) {
    return this.prospectosService.cambiarEstado(id, dto);
  }

  @Post(':id/comprar')
  comprar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ComprarProspectoDto) {
    return this.prospectosService.comprar(id, dto);
  }

  @Roles(Rol.ADMIN)
  @Delete(':id')
  eliminar(@Param('id', ParseUUIDPipe) id: string) {
    return this.prospectosService.eliminar(id);
  }
}
