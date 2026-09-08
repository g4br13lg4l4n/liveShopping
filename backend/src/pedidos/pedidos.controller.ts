import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  ParseUUIDPipe,
} from '@nestjs/common';
import { PedidosService } from './pedidos.service.js';
import { CreatePedidoDto } from './dto/create-pedido.dto.js';
import { UpdateEstadoPedidoDto } from './dto/update-estado-pedido.dto.js';
import { UpdateEntregaDto } from './dto/update-entrega.dto.js';
import { MarcarProblemaDto } from './dto/marcar-problema.dto.js';
import { EstadoPedido } from './enums/estado-pedido.enum.js';

@Controller('pedidos')
export class PedidosController {
  constructor(private readonly pedidosService: PedidosService) {}

  @Get()
  async listar(
    @Query('estado') estado?: EstadoPedido,
    @Query('liveId') liveId?: string,
    @Query('clienteId') clienteId?: string,
  ) {
    const pedidos = await this.pedidosService.listar({ estado, liveId, clienteId });
    return pedidos.map((p) => ({ ...p, resumen: this.pedidosService.resumenFinanciero(p) }));
  }

  @Get(':id')
  async obtener(@Param('id', ParseUUIDPipe) id: string) {
    const pedido = await this.pedidosService.obtenerPorId(id);
    return { ...pedido, resumen: this.pedidosService.resumenFinanciero(pedido) };
  }

  @Post()
  async crear(@Body() dto: CreatePedidoDto) {
    // `consolidado` le dice al frontend si esto abrio un pedido nuevo o se
    // sumo a la cuenta que el cliente ya tenia abierta en el live, para
    // avisarlo en pantalla en vez de consolidar en silencio.
    const { pedido, consolidado } = await this.pedidosService.crear(dto);
    return { ...pedido, consolidado };
  }

  @Patch(':id/estado')
  cambiarEstado(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateEstadoPedidoDto) {
    return this.pedidosService.cambiarEstado(id, dto);
  }

  @Patch(':id/entrega')
  actualizarEntrega(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateEntregaDto) {
    return this.pedidosService.actualizarEntrega(id, dto);
  }

  @Patch(':id/problema')
  marcarProblema(@Param('id', ParseUUIDPipe) id: string, @Body() dto: MarcarProblemaDto) {
    return this.pedidosService.marcarProblema(id, dto);
  }
}
