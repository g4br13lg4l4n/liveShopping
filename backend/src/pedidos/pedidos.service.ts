import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Pedido } from './entities/pedido.entity.js';
import { PedidoItem } from './entities/pedido-item.entity.js';
import { Producto } from '../productos/entities/producto.entity.js';
import { EstadosProductoService } from '../estados-producto/estados-producto.service.js';
import { CreatePedidoDto } from './dto/create-pedido.dto.js';
import { UpdateEstadoPedidoDto } from './dto/update-estado-pedido.dto.js';
import { UpdateEntregaDto } from './dto/update-entrega.dto.js';
import { MarcarProblemaDto } from './dto/marcar-problema.dto.js';
import { EstadoPedido, TRANSICIONES_VALIDAS } from './enums/estado-pedido.enum.js';
import { ClientesService } from '../clientes/clientes.service.js';
import { Cliente } from '../clientes/entities/cliente.entity.js';
import { calcularMargen } from '../productos/pricing.util.js';

export interface ResumenFinancieroPedido {
  totalVendido: number;
  costoTotal: number;
  gananciaBruta: number;
  gananciaNeta: number;
}

@Injectable()
export class PedidosService {
  constructor(
    @InjectRepository(Pedido) private readonly pedidosRepo: Repository<Pedido>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly clientesService: ClientesService,
    private readonly estadosProductoService: EstadosProductoService,
  ) {}

  async listar(filtros?: { estado?: EstadoPedido; liveId?: string; clienteId?: string }) {
    return this.pedidosRepo.find({
      where: {
        ...(filtros?.estado ? { estado: filtros.estado } : {}),
        ...(filtros?.liveId ? { liveId: filtros.liveId } : {}),
        ...(filtros?.clienteId ? { clienteId: filtros.clienteId } : {}),
      },
      relations: { cliente: true, items: { producto: true }, pagos: true },
      order: { creadoEn: 'DESC' },
    });
  }

  async obtenerPorId(id: string): Promise<Pedido> {
    const pedido = await this.pedidosRepo.findOne({
      where: { id },
      relations: { cliente: true, items: { producto: true }, pagos: true, live: true },
    });
    if (!pedido) throw new NotFoundException('Pedido no encontrado');
    return pedido;
  }

  /**
   * Calcula el resumen financiero real del pedido reaplicando el filtro
   * financiero sobre el snapshot de costos guardado en cada item (no
   * sobre el costo actual del producto, que pudo cambiar despues).
   */
  resumenFinanciero(pedido: Pedido): ResumenFinancieroPedido {
    let totalVendido = 0;
    let costoTotal = 0;
    let gananciaBruta = 0;

    for (const item of pedido.items) {
      const precio = Number(item.precioUnitarioVendido);
      const { margen } = calcularMargen(precio, {
        costoUnitario: Number(item.costoUnitarioSnapshot),
        empaque: Number(item.empaqueSnapshot),
        envio: Number(item.envioSnapshot),
        comisionPct: Number(item.comisionPctSnapshot),
        descuentoEsperadoPct: 0,
        mermaPct: Number(item.mermaPctSnapshot),
      });
      totalVendido += precio * item.cantidad;
      costoTotal += Number(item.costoUnitarioSnapshot) * item.cantidad;
      gananciaBruta += margen * item.cantidad;
    }

    const gananciaNeta = gananciaBruta - Number(pedido.descuento) - Number(pedido.costoEnvio);

    return {
      totalVendido: Math.round(totalVendido * 100) / 100,
      costoTotal: Math.round(costoTotal * 100) / 100,
      gananciaBruta: Math.round(gananciaBruta * 100) / 100,
      gananciaNeta: Math.round(gananciaNeta * 100) / 100,
    };
  }

  /**
   * Operacion critica: crear un pedido y descontar stock de forma ATOMICA.
   *
   * Durante un live, dos operadores (o el mismo operador dos veces por
   * error) pueden intentar vender el ultimo producto disponible casi al
   * mismo tiempo. Para evitar la sobreventa, todo el proceso corre dentro
   * de una unica transaccion de base de datos que bloquea cada fila de
   * producto (`SELECT ... FOR UPDATE`) antes de leer su stock: la segunda
   * transaccion que intente tocar el mismo producto queda esperando hasta
   * que la primera termine (commit o rollback), y entonces ve el stock ya
   * actualizado. Si CUALQUIER producto no tiene stock suficiente, se
   * revierte todo el pedido (ningun producto se descuenta a medias).
   */
  async crear(dto: CreatePedidoDto): Promise<Pedido> {
    const clienteId = dto.clienteId
      ? dto.clienteId
      : (await this.clientesService.buscarOCrear(dto.cliente!)).id;

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const cliente = await queryRunner.manager.findOne(Cliente, {
        where: { id: clienteId },
      });
      if (!cliente) throw new NotFoundException('Cliente no encontrado');

      // Catalogo de estados de producto, leido una sola vez fuera del
      // loop (y SIN bloquear sus filas: son compartidas por muchos
      // productos, bloquearlas serializaria todas las ventas a la vez).
      const estados = await this.estadosProductoService.listar();
      const estadosPorId = new Map(estados.map((e) => [e.id, e]));
      const estadoAgotado = estados.find((e) => e.esEstadoAgotado) ?? null;

      const itemsAGuardar: PedidoItem[] = [];

      for (const itemDto of dto.items) {
        // FOR UPDATE: bloquea la fila hasta que termine esta transaccion.
        const producto = await queryRunner.manager
          .getRepository(Producto)
          .createQueryBuilder('producto')
          .setLock('pessimistic_write')
          .where('producto.id = :id', { id: itemDto.productoId })
          .getOne();

        if (!producto) {
          throw new NotFoundException(`Producto ${itemDto.productoId} no encontrado`);
        }
        if (estadosPorId.get(producto.estadoId)?.bloqueaVenta) {
          throw new ConflictException(`El producto "${producto.nombre}" ya no esta disponible`);
        }
        if (producto.stockDisponible < itemDto.cantidad) {
          throw new ConflictException(
            `Stock insuficiente de "${producto.nombre}": disponible ${producto.stockDisponible}, solicitado ${itemDto.cantidad}`,
          );
        }

        producto.stockDisponible -= itemDto.cantidad;
        if (producto.stockDisponible === 0 && estadoAgotado) producto.estadoId = estadoAgotado.id;
        await queryRunner.manager.save(Producto, producto);

        const item = new PedidoItem();
        item.productoId = producto.id;
        item.cantidad = itemDto.cantidad;
        item.precioUnitarioVendido = String(itemDto.precioUnitarioVendido);
        item.costoUnitarioSnapshot = producto.costoUnitario;
        item.empaqueSnapshot = producto.empaque;
        item.envioSnapshot = producto.envio;
        item.comisionPctSnapshot = producto.comisionPct;
        item.mermaPctSnapshot = producto.mermaPct;
        itemsAGuardar.push(item);
      }

      const pedido = queryRunner.manager.create(Pedido, {
        clienteId,
        liveId: dto.liveId ?? null,
        canal: dto.canal,
        descuento: String(dto.descuento ?? 0),
        tipoEntrega: dto.tipoEntrega ?? null,
        direccionEntrega: dto.direccionEntrega ?? cliente.direccion ?? null,
        zonaEntrega: dto.zonaEntrega ?? cliente.zona ?? null,
        costoEnvio: String(dto.costoEnvio ?? 0),
        responsableEntrega: dto.responsableEntrega ?? null,
        fechaProgramada: dto.fechaProgramada ?? null,
        notas: dto.notas ?? null,
        items: itemsAGuardar,
      });

      const pedidoGuardado = await queryRunner.manager.save(Pedido, pedido);
      await queryRunner.commitTransaction();
      return this.obtenerPorId(pedidoGuardado.id);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  /**
   * Cambia el estado del pedido validando que la transicion tenga sentido
   * (ver TRANSICIONES_VALIDAS). Si el nuevo estado es "cancelado", el
   * stock descontado se repone dentro de la misma transaccion.
   */
  async cambiarEstado(id: string, dto: UpdateEstadoPedidoDto): Promise<Pedido> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const pedido = await queryRunner.manager.findOne(Pedido, {
        where: { id },
        relations: { items: true },
      });
      if (!pedido) throw new NotFoundException('Pedido no encontrado');

      const permitidas = TRANSICIONES_VALIDAS[pedido.estado];
      if (!permitidas.includes(dto.estado)) {
        throw new BadRequestException(
          `No se puede pasar de "${pedido.estado}" a "${dto.estado}". Transiciones validas desde aqui: ${permitidas.join(', ') || 'ninguna (estado final)'}`,
        );
      }

      if (dto.estado === EstadoPedido.CANCELADO) {
        for (const item of pedido.items) {
          await queryRunner.manager
            .createQueryBuilder()
            .update(Producto)
            .set({ stockDisponible: () => `stock_disponible + ${item.cantidad}` })
            .where('id = :id', { id: item.productoId })
            .execute();
        }
      }

      pedido.estado = dto.estado;
      if (dto.motivo) pedido.notas = [pedido.notas, dto.motivo].filter(Boolean).join(' | ');

      await queryRunner.manager.save(Pedido, pedido);
      await queryRunner.commitTransaction();
      return this.obtenerPorId(id);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async actualizarEntrega(id: string, dto: UpdateEntregaDto): Promise<Pedido> {
    const pedido = await this.obtenerPorId(id);
    Object.assign(pedido, {
      ...dto,
      costoEnvio: dto.costoEnvio !== undefined ? String(dto.costoEnvio) : pedido.costoEnvio,
    });
    await this.pedidosRepo.save(pedido);
    return this.obtenerPorId(id);
  }

  async marcarProblema(id: string, dto: MarcarProblemaDto): Promise<Pedido> {
    const pedido = await this.obtenerPorId(id);
    pedido.problema = dto.problema;
    pedido.problemaDetalle = dto.problemaDetalle ?? null;
    await this.pedidosRepo.save(pedido);
    return pedido;
  }
}
