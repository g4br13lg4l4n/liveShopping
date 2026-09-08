import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository, InjectDataSource } from '@nestjs/typeorm';
import { Repository, DataSource, In } from 'typeorm';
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
import { DireccionesService } from '../direcciones/direcciones.service.js';
import { calcularMargen } from '../productos/pricing.util.js';
import { Live } from '../lives/entities/live.entity.js';
import { EstadoLive } from '../lives/enums/estado-live.enum.js';
import { PagosService } from '../pagos/pagos.service.js';
import { EstadoPago } from '../pagos/enums/estado-pago.enum.js';
import { ESTADOS_CUENTA_ABIERTA, fusionarCuentaAbierta } from './cuenta-live.util.js';
import { calcularResumenCobro } from './cobro.util.js';

/** `consolidado` = la venta se agrego a una cuenta que el cliente ya
 * tenia abierta en este live, en vez de abrir un pedido nuevo. */
export interface ResultadoCrearPedido {
  pedido: Pedido;
  consolidado: boolean;
}

export interface ResumenFinancieroPedido {
  /** Lo vendido en productos (cifra de VENTAS para reportes). */
  totalVendido: number;
  costoTotal: number;
  gananciaBruta: number;
  gananciaNeta: number;
  // --- Cobranza: lo que el cliente debe pagar por este pedido. Se calcula
  // aqui (con los items y pagos que ya vienen cargados) para que ninguna
  // pantalla tenga que rehacer la cuenta por su lado y terminar
  // contradiciendo a Pagos. Ver cobro.util.ts.
  /** Productos - descuento + envio: lo que el cliente paga. */
  totalACobrar: number;
  totalPagado: number;
  saldoPendiente: number;
  estadoPago: EstadoPago;
}

interface SnapshotDireccion {
  direccionId: string | null;
  direccionEntrega: string | null;
  zonaEntrega: string | null;
  latEntrega: string | null;
  lngEntrega: string | null;
}

@Injectable()
export class PedidosService {
  constructor(
    @InjectRepository(Pedido) private readonly pedidosRepo: Repository<Pedido>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly clientesService: ClientesService,
    private readonly estadosProductoService: EstadosProductoService,
    private readonly direccionesService: DireccionesService,
    // Repositorio de Live inyectado directamente (no LivesModule, ver el
    // comentario en pedidos.module.ts): solo se usa para saber cual live
    // esta en_vivo ahora mismo y asignarselo al pedido nuevo.
    @InjectRepository(Live) private readonly livesRepo: Repository<Live>,
    private readonly pagosService: PagosService,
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

    // pagos puede no venir cargado segun quien llame (ej. KPIs de lives):
    // sin abonos el saldo es simplemente todo el total.
    const cobro = calcularResumenCobro(
      pedido.items,
      pedido.descuento,
      pedido.costoEnvio,
      pedido.pagos ?? [],
    );

    return {
      totalVendido: Math.round(totalVendido * 100) / 100,
      costoTotal: Math.round(costoTotal * 100) / 100,
      gananciaBruta: Math.round(gananciaBruta * 100) / 100,
      gananciaNeta: Math.round(gananciaNeta * 100) / 100,
      totalACobrar: cobro.totalACobrar,
      totalPagado: cobro.totalPagado,
      saldoPendiente: cobro.saldoPendiente,
      estadoPago: cobro.estado,
    };
  }

  /**
   * Resuelve el snapshot de direccion/coordenadas de un pedido nuevo:
   *  - Si se elige una direccion guardada (direccionId), se toma su
   *    texto y lat/lng (el texto puede sobreescribirse a mano si viene
   *    explicito en direccionEntrega/zonaEntrega).
   *  - Si no se elige ninguna pero se escribio direccion a mano, se usa
   *    tal cual (sin direccionId ni coordenadas: es solo texto).
   *  - Si no viene nada, se usa la direccion predeterminada del cliente
   *    (si tiene alguna guardada) para no dejar el pedido sin direccion
   *    cuando el cliente ya la tenia registrada.
   */
  private async resolverDireccionEntrega(
    clienteId: string,
    entrada: { direccionId?: string; direccionEntrega?: string; zonaEntrega?: string },
  ): Promise<SnapshotDireccion> {
    if (entrada.direccionId) {
      const direccion = await this.direccionesService.obtenerParaPedido(clienteId, entrada.direccionId);
      return {
        direccionId: direccion.id,
        direccionEntrega: entrada.direccionEntrega ?? direccion.direccion,
        zonaEntrega: entrada.zonaEntrega ?? direccion.zona,
        latEntrega: direccion.lat,
        lngEntrega: direccion.lng,
      };
    }

    if (entrada.direccionEntrega) {
      return {
        direccionId: null,
        direccionEntrega: entrada.direccionEntrega,
        zonaEntrega: entrada.zonaEntrega ?? null,
        latEntrega: null,
        lngEntrega: null,
      };
    }

    const direcciones = await this.direccionesService.listarPorCliente(clienteId);
    const predeterminada = direcciones.find((d) => d.predeterminada) ?? null;
    if (!predeterminada) {
      return { direccionId: null, direccionEntrega: null, zonaEntrega: null, latEntrega: null, lngEntrega: null };
    }
    return {
      direccionId: predeterminada.id,
      direccionEntrega: predeterminada.direccion,
      zonaEntrega: predeterminada.zona,
      latEntrega: predeterminada.lat,
      lngEntrega: predeterminada.lng,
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
  async crear(dto: CreatePedidoDto): Promise<ResultadoCrearPedido> {
    const clienteId = dto.clienteId
      ? dto.clienteId
      : (await this.clientesService.buscarOCrear(dto.cliente!)).id;

    // Se resuelve fuera de la transaccion (igual que buscarOCrear arriba):
    // son lecturas sobre un catalogo del cliente, no algo que necesite el
    // bloqueo pessimista de la transaccion de stock.
    const direccionSnapshot = await this.resolverDireccionEntrega(clienteId, {
      direccionId: dto.direccionId,
      direccionEntrega: dto.direccionEntrega,
      zonaEntrega: dto.zonaEntrega,
    });

    // Si no se especifica un live explicito, se asigna automaticamente el
    // que este en_vivo ahora mismo (si hay alguno): asi, mientras dura la
    // transmision, no hace falta elegir el live pedido por pedido. Fuera
    // de un live (o si dto.liveId viene explicito) se respeta lo que
    // llegue.
    const liveId = dto.liveId ?? (await this.livesRepo.findOne({ where: { estado: EstadoLive.EN_VIVO } }))?.id ?? null;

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

      // Datos de entrega/cobro que trae esta venta, en el formato que
      // entiende el helper de fusion (ver cuenta-live.util.ts).
      const valoresEntrantes = {
        descuento: dto.descuento ?? 0,
        costoEnvio: dto.costoEnvio ?? 0,
        direccionId: direccionSnapshot.direccionId,
        direccionEntrega: direccionSnapshot.direccionEntrega,
        zonaEntrega: direccionSnapshot.zonaEntrega,
        latEntrega: direccionSnapshot.latEntrega,
        lngEntrega: direccionSnapshot.lngEntrega,
        tipoEntrega: dto.tipoEntrega ?? null,
        responsableEntrega: dto.responsableEntrega ?? null,
        fechaProgramada: dto.fechaProgramada ?? null,
        notas: dto.notas ?? null,
      };

      // Durante un live, si el cliente ya tiene una cuenta abierta en esa
      // misma transmision, la venta se acumula ahi en vez de abrir otro
      // pedido: un cliente que compra en tres momentos del live sigue
      // siendo una entrega, un saldo y un envio. Fuera de un live no se
      // consolida nada (cada registro es su propio pedido, como siempre).
      //
      // Se carga SIN relaciones a proposito: `direccion` es una relacion
      // que convive con su columna FK explicita (direccion_id), y si se
      // cargara junto con la relacion, al reasignar solo direccionId
      // TypeORM guardaria el valor viejo de la relacion (el mismo problema
      // que ya se corrigio en ProductosService.actualizar).
      const cuentaAbierta = liveId
        ? await queryRunner.manager.findOne(Pedido, {
            where: { clienteId, liveId, estado: In(ESTADOS_CUENTA_ABIERTA) },
            order: { creadoEn: 'DESC' },
          })
        : null;

      if (cuentaAbierta) {
        const fusion = fusionarCuentaAbierta(
          {
            descuento: Number(cuentaAbierta.descuento),
            costoEnvio: Number(cuentaAbierta.costoEnvio),
            direccionId: cuentaAbierta.direccionId,
            direccionEntrega: cuentaAbierta.direccionEntrega,
            zonaEntrega: cuentaAbierta.zonaEntrega,
            latEntrega: cuentaAbierta.latEntrega,
            lngEntrega: cuentaAbierta.lngEntrega,
            tipoEntrega: cuentaAbierta.tipoEntrega,
            responsableEntrega: cuentaAbierta.responsableEntrega,
            fechaProgramada: cuentaAbierta.fechaProgramada,
            notas: cuentaAbierta.notas,
          },
          valoresEntrantes,
        );

        Object.assign(cuentaAbierta, {
          descuento: String(fusion.descuento),
          costoEnvio: String(fusion.costoEnvio),
          direccionId: fusion.direccionId,
          direccionEntrega: fusion.direccionEntrega,
          zonaEntrega: fusion.zonaEntrega,
          latEntrega: fusion.latEntrega,
          lngEntrega: fusion.lngEntrega,
          tipoEntrega: fusion.tipoEntrega,
          responsableEntrega: fusion.responsableEntrega,
          fechaProgramada: fusion.fechaProgramada,
          notas: fusion.notas,
        });
        await queryRunner.manager.save(Pedido, cuentaAbierta);

        for (const item of itemsAGuardar) item.pedidoId = cuentaAbierta.id;
        await queryRunner.manager.save(PedidoItem, itemsAGuardar);

        await queryRunner.commitTransaction();
        return { pedido: await this.obtenerPorId(cuentaAbierta.id), consolidado: true };
      }

      const pedido = queryRunner.manager.create(Pedido, {
        clienteId,
        liveId,
        canal: dto.canal,
        descuento: String(valoresEntrantes.descuento),
        tipoEntrega: valoresEntrantes.tipoEntrega,
        direccionId: valoresEntrantes.direccionId,
        direccionEntrega: valoresEntrantes.direccionEntrega,
        zonaEntrega: valoresEntrantes.zonaEntrega,
        latEntrega: valoresEntrantes.latEntrega,
        lngEntrega: valoresEntrantes.lngEntrega,
        costoEnvio: String(valoresEntrantes.costoEnvio),
        responsableEntrega: valoresEntrantes.responsableEntrega,
        fechaProgramada: valoresEntrantes.fechaProgramada,
        notas: valoresEntrantes.notas,
        items: itemsAGuardar,
      });

      const pedidoGuardado = await queryRunner.manager.save(Pedido, pedido);
      await queryRunner.commitTransaction();
      return { pedido: await this.obtenerPorId(pedidoGuardado.id), consolidado: false };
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

      // "Pagado" a mano solo se permite si el pedido ya esta cubierto por
      // completo segun los abonos reales (Pagos): si no, el Estado del
      // pedido y el estado de Pago quedarian contradiciendose (uno dice
      // pagado, el otro pendiente). El camino normal para llegar aqui es
      // registrar el abono en Pagos, que ya avanza el estado solo; esto
      // solo cubre el caso de un pedido que se pago de una vez sin pasar
      // por Confirmado.
      if (dto.estado === EstadoPedido.PAGADO) {
        const resumenPago = await this.pagosService.resumen(id);
        if (resumenPago.estado !== EstadoPago.PAGADO) {
          throw new BadRequestException(
            `Este pedido aun no esta cubierto por completo (falta $${resumenPago.saldoPendiente.toFixed(2)}). Registra el abono en Pagos: el estado avanza a "pagado" solo cuando quede cubierto.`,
          );
        }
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

    // La direccion/coordenadas se resuelven aparte del resto del dto,
    // porque "elegir una direccion guardada" y "escribir texto a mano" y
    // "solo mover el pin" son tres formas distintas de tocar el mismo
    // snapshot y no deben pisarse entre si.
    let direccionPatch: Partial<Pedido> = {};
    if (dto.direccionId) {
      const direccion = await this.direccionesService.obtenerParaPedido(pedido.clienteId, dto.direccionId);
      direccionPatch = {
        direccionId: direccion.id,
        direccionEntrega: dto.direccionEntrega ?? direccion.direccion,
        zonaEntrega: dto.zonaEntrega ?? direccion.zona,
        latEntrega: direccion.lat,
        lngEntrega: direccion.lng,
      };
    } else if (dto.direccionEntrega !== undefined || dto.zonaEntrega !== undefined) {
      // Edicion manual del texto: se desliga de la direccion guardada que
      // tuviera antes (si el texto ya no corresponde a esa fila, no tiene
      // sentido seguir apuntandole).
      direccionPatch = {
        direccionId: null,
        ...(dto.latEntrega !== undefined ? { latEntrega: String(dto.latEntrega) } : {}),
        ...(dto.lngEntrega !== undefined ? { lngEntrega: String(dto.lngEntrega) } : {}),
      };
    } else if (dto.latEntrega !== undefined || dto.lngEntrega !== undefined) {
      // Solo se ajusto el pin en el mapa, sin tocar el texto ni ligar a
      // una direccion guardada distinta.
      direccionPatch = {
        ...(dto.latEntrega !== undefined ? { latEntrega: String(dto.latEntrega) } : {}),
        ...(dto.lngEntrega !== undefined ? { lngEntrega: String(dto.lngEntrega) } : {}),
      };
    }

    // guardarEnDireccion no es una columna del pedido: es una instruccion
    // sobre que hacer ademas de guardarlo, asi que se saca antes del assign.
    const { guardarEnDireccion, ...datosEntrega } = dto;

    Object.assign(pedido, {
      ...datosEntrega,
      ...direccionPatch,
      costoEnvio: dto.costoEnvio !== undefined ? String(dto.costoEnvio) : pedido.costoEnvio,
    });
    await this.pedidosRepo.save(pedido);

    // Si se ubico el pedido en el mapa y venia ligado a una direccion del
    // historial del cliente, esa direccion "aprende" el punto: la proxima
    // entrega a ese domicilio ya nace ubicada. Si el pedido tenia la
    // direccion escrita a mano (sin direccionId) no hay nada que
    // actualizar y el punto se queda solo en el pedido.
    if (
      guardarEnDireccion &&
      pedido.direccionId &&
      dto.latEntrega !== undefined &&
      dto.lngEntrega !== undefined
    ) {
      await this.direccionesService.actualizar(pedido.clienteId, pedido.direccionId, {
        lat: dto.latEntrega,
        lng: dto.lngEntrega,
      });
    }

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
