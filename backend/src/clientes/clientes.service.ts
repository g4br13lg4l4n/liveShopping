import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';
import { Cliente } from './entities/cliente.entity.js';
import { CreateClienteDto } from './dto/create-cliente.dto.js';
import { UpdateClienteDto } from './dto/update-cliente.dto.js';
import { EstadoPedido } from '../pedidos/enums/estado-pedido.enum.js';
import { DireccionesService } from '../direcciones/direcciones.service.js';

export interface ProductoFavorito {
  productoId: string;
  nombre: string;
  cantidadTotal: number;
}

export interface ResumenHistorialCliente {
  totalGastado: number;
  pedidosTotales: number;
  pedidosValidos: number;
  ticketPromedio: number;
  productoFavorito: ProductoFavorito | null;
  ultimaCompra: Date | null;
  clienteFrecuente: boolean;
}

@Injectable()
export class ClientesService {
  constructor(
    @InjectRepository(Cliente)
    private readonly clientesRepo: Repository<Cliente>,
    private readonly direccionesService: DireccionesService,
  ) {}

  /**
   * Autocompletado para el registro rapido durante un live: busca por
   * nombre O telefono (ILIKE, insensible a mayusculas/acentos basicos),
   * limitado a 10 resultados. Esto es lo que evita registrar al mismo
   * cliente dos veces con datos ligeramente distintos.
   */
  async buscar(texto: string): Promise<Cliente[]> {
    if (!texto || texto.trim().length < 2) return [];
    const like = `%${texto.trim()}%`;
    return this.clientesRepo.find({
      where: [{ nombre: ILike(like) }, { telefono: ILike(like) }],
      take: 10,
      order: { nombre: 'ASC' },
    });
  }

  async listar(): Promise<Cliente[]> {
    return this.clientesRepo.find({ order: { nombre: 'ASC' } });
  }

  async obtenerPorId(id: string, incluirHistorial = false): Promise<Cliente> {
    const cliente = await this.clientesRepo.findOne({
      where: { id },
      // Las direcciones se cargan siempre (son pocas y livianas): la
      // ficha del cliente las necesita para mostrarlas sin pedir el
      // historial completo de pedidos.
      relations: incluirHistorial
        ? { pedidos: { items: { producto: true }, pagos: true }, direcciones: true }
        : { direcciones: true },
    });
    if (!cliente) throw new NotFoundException('Cliente no encontrado');
    return cliente;
  }

  /**
   * Resumen financiero + de comportamiento del cliente, calculado sobre
   * su historial de pedidos (nunca persistido: se deriva cada vez que se
   * pide, igual que el resto de los reportes del sistema).
   *
   * "Validos" excluye pedidos cancelados: un pedido cancelado no
   * representa ni gasto real ni intencion de compra confiable, asi que
   * no cuenta para totalGastado, ticketPromedio, ultimaCompra ni el
   * umbral de cliente frecuente.
   */
  async resumenHistorial(id: string): Promise<{ cliente: Cliente; resumen: ResumenHistorialCliente }> {
    const cliente = await this.obtenerPorId(id, true);
    const pedidosValidos = cliente.pedidos.filter((p) => p.estado !== EstadoPedido.CANCELADO);

    let totalGastado = 0;
    const cantidadPorProducto = new Map<string, { nombre: string; cantidadTotal: number }>();
    let ultimaCompra: Date | null = null;

    for (const pedido of pedidosValidos) {
      const totalItems = pedido.items.reduce(
        (suma, item) => suma + Number(item.precioUnitarioVendido) * item.cantidad,
        0,
      );
      totalGastado += totalItems - Number(pedido.descuento) + Number(pedido.costoEnvio);

      for (const item of pedido.items) {
        const previo = cantidadPorProducto.get(item.productoId);
        const nombre = item.producto?.nombre ?? previo?.nombre ?? '';
        cantidadPorProducto.set(item.productoId, {
          nombre,
          cantidadTotal: (previo?.cantidadTotal ?? 0) + item.cantidad,
        });
      }

      if (!ultimaCompra || pedido.creadoEn > ultimaCompra) ultimaCompra = pedido.creadoEn;
    }

    let productoFavorito: ProductoFavorito | null = null;
    for (const [productoId, datos] of cantidadPorProducto) {
      if (!productoFavorito || datos.cantidadTotal > productoFavorito.cantidadTotal) {
        productoFavorito = { productoId, nombre: datos.nombre, cantidadTotal: datos.cantidadTotal };
      }
    }

    const resumen: ResumenHistorialCliente = {
      totalGastado: Math.round(totalGastado * 100) / 100,
      pedidosTotales: cliente.pedidos.length,
      pedidosValidos: pedidosValidos.length,
      ticketPromedio:
        pedidosValidos.length > 0
          ? Math.round((totalGastado / pedidosValidos.length) * 100) / 100
          : 0,
      productoFavorito,
      ultimaCompra,
      // Umbral practico del negocio: 3+ pedidos validos = cliente frecuente.
      clienteFrecuente: pedidosValidos.length >= 3,
    };

    return { cliente, resumen };
  }

  /** Datos de Cliente propiamente (sin los campos que solo sirven para
   * sembrar una Direccion). */
  private datosCliente(dto: CreateClienteDto) {
    return { nombre: dto.nombre, telefono: dto.telefono, notas: dto.notas };
  }

  /**
   * Si el dto trae una direccion de texto, siembra una primera fila en
   * el historial de direcciones del cliente. No se usa para clientes que
   * ya tienen direcciones guardadas (ver buscarOCrear): ahi el registro
   * rapido de un pedido no debe multiplicar direcciones en automatico.
   */
  private async sembrarDireccionInicial(clienteId: string, dto: CreateClienteDto): Promise<void> {
    if (!dto.direccion) return;
    await this.direccionesService.crear(clienteId, {
      direccion: dto.direccion,
      zona: dto.zona,
      referenciasEntrega: dto.referenciasEntrega,
      lat: dto.lat,
      lng: dto.lng,
    });
  }

  /**
   * Busca un cliente existente por telefono (criterio primario y mas
   * confiable) y si no hay telefono, por coincidencia exacta de nombre.
   * Si no encuentra nada, crea uno nuevo. Este es el metodo que usa
   * Pedidos al registrar una venta para no duplicar clientes.
   */
  async buscarOCrear(dto: CreateClienteDto): Promise<Cliente> {
    let existente: Cliente | null = null;

    if (dto.telefono) {
      existente = await this.clientesRepo.findOne({ where: { telefono: dto.telefono } });
    }
    if (!existente) {
      existente = await this.clientesRepo.findOne({
        where: { nombre: ILike(dto.nombre.trim()) },
      });
    }

    if (existente) {
      // Completa datos que el cliente no tenia (sin pisar lo que ya existia).
      let cambio = false;
      if (!existente.telefono && dto.telefono) { existente.telefono = dto.telefono; cambio = true; }
      if (cambio) await this.clientesRepo.save(existente);

      // Solo se siembra una direccion automatica si el cliente aun no
      // tiene ninguna guardada: si ya tiene, un registro rapido de
      // pedido no debe multiplicarle direcciones sin que el usuario lo
      // pida explicitamente (eso se hace desde la ficha del cliente).
      const tieneDirecciones = await this.direccionesService
        .listarPorCliente(existente.id)
        .then((direcciones) => direcciones.length > 0);
      if (!tieneDirecciones) await this.sembrarDireccionInicial(existente.id, dto);

      return this.obtenerPorId(existente.id);
    }

    const nuevo = this.clientesRepo.create(this.datosCliente(dto));
    const guardado = await this.clientesRepo.save(nuevo);
    await this.sembrarDireccionInicial(guardado.id, dto);
    return this.obtenerPorId(guardado.id);
  }

  async crear(dto: CreateClienteDto): Promise<Cliente> {
    const cliente = this.clientesRepo.create(this.datosCliente(dto));
    const guardado = await this.clientesRepo.save(cliente);
    await this.sembrarDireccionInicial(guardado.id, dto);
    return this.obtenerPorId(guardado.id);
  }

  async actualizar(id: string, dto: UpdateClienteDto): Promise<Cliente> {
    const cliente = await this.obtenerPorId(id);
    Object.assign(cliente, dto);
    return this.clientesRepo.save(cliente);
  }
}
