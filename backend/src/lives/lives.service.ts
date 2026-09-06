import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Live } from './entities/live.entity.js';
import { Producto } from '../productos/entities/producto.entity.js';
import { CreateLiveDto } from './dto/create-live.dto.js';
import { UpdateLiveDto } from './dto/update-live.dto.js';
import { PedidosService } from '../pedidos/pedidos.service.js';
import { EstadoPedido } from '../pedidos/enums/estado-pedido.enum.js';

export interface KpisLive {
  pedidosGenerados: number;
  ventasTotales: number;
  gananciaTotal: number;
  productosMasPedidos: { productoId: string; nombre: string; cantidadTotal: number }[];
}

@Injectable()
export class LivesService {
  constructor(
    @InjectRepository(Live) private readonly livesRepo: Repository<Live>,
    @InjectRepository(Producto) private readonly productosRepo: Repository<Producto>,
    private readonly pedidosService: PedidosService,
  ) {}

  async listar(): Promise<Live[]> {
    return this.livesRepo.find({
      relations: { productosMostrados: true },
      order: { fecha: 'DESC' },
    });
  }

  private async obtenerEntidad(id: string): Promise<Live> {
    const live = await this.livesRepo.findOne({
      where: { id },
      relations: { productosMostrados: true },
    });
    if (!live) throw new NotFoundException('Live no encontrado');
    return live;
  }

  async obtenerConKpis(id: string): Promise<{ live: Live; kpis: KpisLive }> {
    const live = await this.obtenerEntidad(id);
    const pedidos = await this.pedidosService.listar({ liveId: id });

    const pedidosValidos = pedidos.filter((p) => p.estado !== EstadoPedido.CANCELADO);

    let ventasTotales = 0;
    let gananciaTotal = 0;
    const conteoProductos = new Map<string, { nombre: string; cantidad: number }>();

    for (const pedido of pedidosValidos) {
      const resumen = this.pedidosService.resumenFinanciero(pedido);
      ventasTotales += resumen.totalVendido;
      gananciaTotal += resumen.gananciaNeta;

      for (const item of pedido.items) {
        const actual = conteoProductos.get(item.productoId) ?? {
          nombre: item.producto?.nombre ?? 'Producto',
          cantidad: 0,
        };
        actual.cantidad += item.cantidad;
        conteoProductos.set(item.productoId, actual);
      }
    }

    const productosMasPedidos = [...conteoProductos.entries()]
      .map(([productoId, v]) => ({ productoId, nombre: v.nombre, cantidadTotal: v.cantidad }))
      .sort((a, b) => b.cantidadTotal - a.cantidadTotal)
      .slice(0, 10);

    return {
      live,
      kpis: {
        pedidosGenerados: pedidosValidos.length,
        ventasTotales: Math.round(ventasTotales * 100) / 100,
        gananciaTotal: Math.round(gananciaTotal * 100) / 100,
        productosMasPedidos,
      },
    };
  }

  async crear(dto: CreateLiveDto): Promise<Live> {
    const productosMostrados = dto.productosMostrados?.length
      ? await this.productosRepo.find({ where: { id: In(dto.productosMostrados) } })
      : [];

    const live = this.livesRepo.create({
      fecha: new Date(dto.fecha),
      plataforma: dto.plataforma,
      productosMostrados,
    });
    return this.livesRepo.save(live);
  }

  async actualizar(id: string, dto: UpdateLiveDto): Promise<Live> {
    const live = await this.obtenerEntidad(id);

    if (dto.productosMostrados) {
      live.productosMostrados = await this.productosRepo.find({
        where: { id: In(dto.productosMostrados) },
      });
    }
    if (dto.comentarios !== undefined) live.comentarios = dto.comentarios;
    if (dto.activo !== undefined) live.activo = dto.activo;

    return this.livesRepo.save(live);
  }
}
