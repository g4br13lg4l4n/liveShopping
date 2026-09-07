import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';
import { Cliente } from './entities/cliente.entity.js';
import { CreateClienteDto } from './dto/create-cliente.dto.js';
import { UpdateClienteDto } from './dto/update-cliente.dto.js';
import { EstadoPedido } from '../pedidos/enums/estado-pedido.enum.js';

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
      relations: incluirHistorial
        ? { pedidos: { items: { producto: true }, pagos: true } }
        : {},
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
      if (!existente.zona && dto.zona) { existente.zona = dto.zona; cambio = true; }
      if (!existente.direccion && dto.direccion) { existente.direccion = dto.direccion; cambio = true; }
      if (!existente.referenciasEntrega && dto.referenciasEntrega) {
        existente.referenciasEntrega = dto.referenciasEntrega;
        cambio = true;
      }
      if (cambio) return this.clientesRepo.save(existente);
      return existente;
    }

    const nuevo = this.clientesRepo.create(dto);
    return this.clientesRepo.save(nuevo);
  }

  async crear(dto: CreateClienteDto): Promise<Cliente> {
    const cliente = this.clientesRepo.create(dto);
    return this.clientesRepo.save(cliente);
  }

  async actualizar(id: string, dto: UpdateClienteDto): Promise<Cliente> {
    const cliente = await this.obtenerPorId(id);
    Object.assign(cliente, dto);
    return this.clientesRepo.save(cliente);
  }
}
