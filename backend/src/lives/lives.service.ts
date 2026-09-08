import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Live } from './entities/live.entity.js';
import { Producto } from '../productos/entities/producto.entity.js';
import { CreateLiveDto } from './dto/create-live.dto.js';
import { UpdateLiveDto } from './dto/update-live.dto.js';
import { PedidosService } from '../pedidos/pedidos.service.js';
import { EstadoPedido } from '../pedidos/enums/estado-pedido.enum.js';
import { EstadoLive } from './enums/estado-live.enum.js';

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

  /** El live en_vivo ahora mismo, si hay uno (nunca hay mas de uno: ver el
   * indice unico parcial de la migracion). Lo usa PedidosService para
   * asignar automaticamente cada pedido nuevo al live activo. */
  async obtenerActivo(): Promise<Live | null> {
    return this.livesRepo.findOne({ where: { estado: EstadoLive.EN_VIVO } });
  }

  /**
   * planeado -> en_vivo. Solo puede haber un live en_vivo a la vez: si ya
   * hay otro transmitiendo, se rechaza en vez de dejar que se pisen (el
   * indice unico de la base tambien lo impediria, pero aqui se valida
   * antes para dar un mensaje claro en vez de un error de base de datos).
   */
  async iniciar(id: string): Promise<Live> {
    const live = await this.obtenerEntidad(id);
    if (live.estado !== EstadoLive.PLANEADO) {
      throw new BadRequestException('Este live ya esta en curso o ya finalizo');
    }
    const enCurso = await this.obtenerActivo();
    if (enCurso) {
      throw new BadRequestException(
        `Ya hay un live en curso (${enCurso.plataforma}, ${enCurso.fecha.toISOString()}); finaliza ese antes de iniciar otro`,
      );
    }
    live.estado = EstadoLive.EN_VIVO;
    live.iniciadoEn = new Date();
    return this.livesRepo.save(live);
  }

  /** en_vivo -> finalizado. A partir de aqui deja de recibir pedidos nuevos
   * de forma automatica. */
  async finalizar(id: string): Promise<Live> {
    const live = await this.obtenerEntidad(id);
    if (live.estado !== EstadoLive.EN_VIVO) {
      throw new BadRequestException('Este live no esta en curso');
    }
    live.estado = EstadoLive.FINALIZADO;
    live.finalizadoEn = new Date();
    return this.livesRepo.save(live);
  }
}
