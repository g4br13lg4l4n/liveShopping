import { Controller, Get, Post, Param, Body, Patch, ParseUUIDPipe } from '@nestjs/common';
import { PagosService } from './pagos.service.js';
import { CreatePagoDto } from './dto/create-pago.dto.js';

@Controller('pedidos/:pedidoId/pagos')
export class PagosController {
  constructor(private readonly pagosService: PagosService) {}

  @Get()
  listar(@Param('pedidoId', ParseUUIDPipe) pedidoId: string) {
    return this.pagosService.listarPorPedido(pedidoId);
  }

  @Get('resumen')
  resumen(@Param('pedidoId', ParseUUIDPipe) pedidoId: string) {
    return this.pagosService.resumen(pedidoId);
  }

  @Post()
  registrar(@Param('pedidoId', ParseUUIDPipe) pedidoId: string, @Body() dto: CreatePagoDto) {
    return this.pagosService.registrarPago(pedidoId, dto);
  }

  @Patch(':pagoId/reembolsar')
  reembolsar(@Param('pagoId', ParseUUIDPipe) pagoId: string) {
    return this.pagosService.marcarReembolsado(pagoId);
  }
}
