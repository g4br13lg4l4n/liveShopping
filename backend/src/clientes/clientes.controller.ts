import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  ParseUUIDPipe,
  ParseBoolPipe,
  DefaultValuePipe,
} from '@nestjs/common';
import { ClientesService } from './clientes.service.js';
import { CreateClienteDto } from './dto/create-cliente.dto.js';
import { UpdateClienteDto } from './dto/update-cliente.dto.js';

@Controller('clientes')
export class ClientesController {
  constructor(private readonly clientesService: ClientesService) {}

  @Get()
  listar(@Query('buscar') buscar?: string) {
    if (buscar) return this.clientesService.buscar(buscar);
    return this.clientesService.listar();
  }

  @Get(':id')
  obtener(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('incluirHistorial', new DefaultValuePipe(false), ParseBoolPipe) incluirHistorial: boolean,
  ) {
    return this.clientesService.obtenerPorId(id, incluirHistorial);
  }

  @Get(':id/historial')
  historial(@Param('id', ParseUUIDPipe) id: string) {
    return this.clientesService.resumenHistorial(id);
  }

  @Post()
  crear(@Body() dto: CreateClienteDto) {
    return this.clientesService.crear(dto);
  }

  @Patch(':id')
  actualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateClienteDto) {
    return this.clientesService.actualizar(id, dto);
  }
}
