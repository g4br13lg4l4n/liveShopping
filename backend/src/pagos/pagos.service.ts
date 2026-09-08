import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Pago } from './entities/pago.entity.js';
import { Pedido } from '../pedidos/entities/pedido.entity.js';
import { CreatePagoDto } from './dto/create-pago.dto.js';
import { EstadoPago } from './enums/estado-pago.enum.js';
import { EstadoPedido } from '../pedidos/enums/estado-pedido.enum.js';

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
    // El orden importa: se revisa primero si ya no queda nada por cobrar
    // (saldoPendiente <= 0) antes de preguntar si hubo algun abono. Si no,
    // un pedido con total $0 (nada que cobrar, ej. cortesia o descuento
    // igual al total) quedaba atorado en "pendiente" para siempre, porque
    // "totalPagado <= 0" se cumplia sin que hiciera falta cobrar nada.
    if (huboReembolso && totalPagado <= 0) estado = EstadoPago.REEMBOLSADO;
    else if (saldoPendiente <= 0) estado = EstadoPago.PAGADO;
    else if (totalPagado <= 0) estado = EstadoPago.PENDIENTE;
    else estado = EstadoPago.PARCIAL;

    return { totalPedido, totalPagado, saldoPendiente, estado };
  }

  async listarPorPedido(pedidoId: string): Promise<Pago[]> {
    return this.pagosRepo.find({ where: { pedidoId }, order: { creadoEn: 'ASC' } });
  }

  async registrarPago(pedidoId: string, dto: CreatePagoDto): Promise<Pago> {
    const pedido = await this.pedidosRepo.findOne({ where: { id: pedidoId } });
    if (!pedido) throw new NotFoundException('Pedido no encontrado');
    if (pedido.estado === EstadoPedido.CANCELADO) {
      throw new BadRequestException('No se pueden registrar pagos en un pedido cancelado');
    }

    const resumenActual = await this.resumen(pedidoId);
    if (resumenActual.estado === EstadoPago.PAGADO) {
      throw new BadRequestException('Este pedido ya esta pagado por completo');
    }

    // El campo es numeric en la base (llega/sale como string); el DTO lo
    // valida como number para que class-validator pueda aplicar @IsNumber/@Min.
    const pago = this.pagosRepo.create({ ...dto, monto: String(dto.monto), pedidoId });
    const guardado = await this.pagosRepo.save(pago);

    // Si con este pago el pedido queda cubierto por completo, se refleja
    // en el estado del pedido en vez de dejar que solo se note en la
    // pantalla de Pagos: asi "marcar como pagado" no depende de un paso
    // manual aparte en Pedidos. Solo se avanza hacia adelante (apartado o
    // confirmado -> pagado); si el pedido ya iba mas alla (empacado,
    // enviado, entregado) no tiene sentido retrocederlo, y si esta
    // cancelado ya se bloqueo arriba.
    const resumenActualizado = await this.resumen(pedidoId);
    if (
      resumenActualizado.estado === EstadoPago.PAGADO &&
      (pedido.estado === EstadoPedido.APARTADO || pedido.estado === EstadoPedido.CONFIRMADO)
    ) {
      pedido.estado = EstadoPedido.PAGADO;
      await this.pedidosRepo.save(pedido);
    }

    return guardado;
  }

  async marcarReembolsado(pagoId: string): Promise<Pago> {
    const pago = await this.pagosRepo.findOne({ where: { id: pagoId } });
    if (!pago) throw new NotFoundException('Pago no encontrado');
    pago.reembolsado = true;
    return this.pagosRepo.save(pago);
  }
}
