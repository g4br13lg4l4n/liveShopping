import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Pago } from './entities/pago.entity.js';
import { Pedido } from '../pedidos/entities/pedido.entity.js';
import { CreatePagoDto } from './dto/create-pago.dto.js';
import { EstadoPago } from './enums/estado-pago.enum.js';

export interface ResumenPago {
  totalPedido: number;
  totalPagado: number;
  saldoPendiente: number;
  estado: EstadoPago;
}

@Injectable()
export class PagosService {
  constructor(
    @InjectRepository(Pago)
    private readonly pagosRepo: Repository<Pago>,
    @InjectRepository(Pedido)
    private readonly pedidosRepo: Repository<Pedido>,
  ) {}

  /** Total a cobrar del pedido: suma de items menos descuento mas costo de envio. */
  private async calcularTotalPedido(pedidoId: string): Promise<number> {
    const pedido = await this.pedidosRepo.findOne({
      where: { id: pedidoId },
      relations: { items: true },
    });
    if (!pedido) throw new NotFoundException('Pedido no encontrado');

    const totalItems = pedido.items.reduce(
      (acc, item) => acc + Number(item.precioUnitarioVendido) * item.cantidad,
      0,
    );
    return totalItems - Number(pedido.descuento) + Number(pedido.costoEnvio);
  }

  async resumen(pedidoId: string): Promise<ResumenPago> {
    const totalPedido = await this.calcularTotalPedido(pedidoId);
    const pagos = await this.pagosRepo.find({ where: { pedidoId } });

    const totalPagado = pagos
      .filter((p) => !p.reembolsado)
      .reduce((acc, p) => acc + Number(p.monto), 0);

    const huboReembolso = pagos.some((p) => p.reembolsado);
    const saldoPendiente = Math.max(0, Math.round((totalPedido - totalPagado) * 100) / 100);

    let estado: EstadoPago;
    if (huboReembolso && totalPagado <= 0) estado = EstadoPago.REEMBOLSADO;
    else if (totalPagado <= 0) estado = EstadoPago.PENDIENTE;
    else if (saldoPendiente > 0) estado = EstadoPago.PARCIAL;
    else estado = EstadoPago.PAGADO;

    return { totalPedido, totalPagado, saldoPendiente, estado };
  }

  async listarPorPedido(pedidoId: string): Promise<Pago[]> {
    return this.pagosRepo.find({ where: { pedidoId }, order: { creadoEn: 'ASC' } });
  }

  async registrarPago(pedidoId: string, dto: CreatePagoDto): Promise<Pago> {
    const resumenActual = await this.resumen(pedidoId);
    if (resumenActual.estado === EstadoPago.PAGADO) {
      throw new BadRequestException('Este pedido ya esta pagado por completo');
    }

    // El campo es numeric en la base (llega/sale como string); el DTO lo
    // valida como number para que class-validator pueda aplicar @IsNumber/@Min.
    const pago = this.pagosRepo.create({ ...dto, monto: String(dto.monto), pedidoId });
    return this.pagosRepo.save(pago);
  }

  async marcarReembolsado(pagoId: string): Promise<Pago> {
    const pago = await this.pagosRepo.findOne({ where: { id: pagoId } });
    if (!pago) throw new NotFoundException('Pago no encontrado');
    pago.reembolsado = true;
    return this.pagosRepo.save(pago);
  }
}
