import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Direccion } from './entities/direccion.entity.js';
import { CreateDireccionDto } from './dto/create-direccion.dto.js';
import { UpdateDireccionDto } from './dto/update-direccion.dto.js';
import { Cliente } from '../clientes/entities/cliente.entity.js';

@Injectable()
export class DireccionesService {
  constructor(
    @InjectRepository(Direccion)
    private readonly direccionesRepo: Repository<Direccion>,
    // Repositorio de Cliente solo para validar que el cliente exista (sin
    // importar ClientesModule completo, para no crear un ciclo entre
    // modulos: ClientesModule ya importa DireccionesModule).
    @InjectRepository(Cliente)
    private readonly clientesRepo: Repository<Cliente>,
  ) {}

  private async validarClienteExiste(clienteId: string): Promise<void> {
    const existe = await this.clientesRepo.exists({ where: { id: clienteId } });
    if (!existe) throw new NotFoundException('Cliente no encontrado');
  }

  async listarPorCliente(clienteId: string): Promise<Direccion[]> {
    await this.validarClienteExiste(clienteId);
    return this.direccionesRepo.find({
      where: { clienteId },
      order: { predeterminada: 'DESC', activa: 'DESC', creadoEn: 'ASC' },
    });
  }

  async obtener(clienteId: string, id: string): Promise<Direccion> {
    const direccion = await this.direccionesRepo.findOne({ where: { id, clienteId } });
    if (!direccion) throw new NotFoundException('Direccion no encontrada');
    return direccion;
  }

  /**
   * Usado por Pedidos al registrar/editar una entrega: valida que la
   * direccion elegida pertenezca al cliente del pedido antes de tomar su
   * snapshot (texto + lat/lng).
   */
  async obtenerParaPedido(clienteId: string, direccionId: string): Promise<Direccion> {
    return this.obtener(clienteId, direccionId);
  }

  /**
   * predeterminada es una bandera de "una sola a la vez" por cliente (hay
   * un indice unico parcial en la base sobre cliente_id). Antes de
   * prenderla en una direccion, hay que apagarla en cualquier otra del
   * mismo cliente que la tuviera — si no, el INSERT/UPDATE que la prende
   * choca con el indice.
   */
  private async apagarPredeterminadaEnOtras(clienteId: string, exceptoId?: string): Promise<void> {
    const query = this.direccionesRepo
      .createQueryBuilder()
      .update(Direccion)
      .set({ predeterminada: false })
      .where('cliente_id = :clienteId', { clienteId })
      .andWhere('predeterminada = true');
    if (exceptoId) query.andWhere('id != :exceptoId', { exceptoId });
    await query.execute();
  }

  async crear(clienteId: string, dto: CreateDireccionDto): Promise<Direccion> {
    await this.validarClienteExiste(clienteId);

    // La primera direccion de un cliente siempre queda como predeterminada
    // (no tendria sentido guardar una direccion y no tener ninguna para
    // entregar); despues de la primera, se respeta lo que pida el dto.
    const yaTieneDirecciones = await this.direccionesRepo.exists({ where: { clienteId } });
    const predeterminada = !yaTieneDirecciones || (dto.predeterminada ?? false);

    // Apagar la bandera en el resto ANTES de insertar la fila nueva con la
    // bandera prendida (el indice unico parcial no permite dos "true" a la
    // vez ni siquiera de forma transitoria).
    if (predeterminada) await this.apagarPredeterminadaEnOtras(clienteId);

    const direccion = this.direccionesRepo.create({
      clienteId,
      etiqueta: dto.etiqueta?.trim() || 'Principal',
      direccion: dto.direccion.trim(),
      zona: dto.zona?.trim() || null,
      referenciasEntrega: dto.referenciasEntrega?.trim() || null,
      lat: dto.lat !== undefined ? String(dto.lat) : null,
      lng: dto.lng !== undefined ? String(dto.lng) : null,
      predeterminada,
      activa: dto.activa ?? true,
    });
    return this.direccionesRepo.save(direccion);
  }

  async actualizar(clienteId: string, id: string, dto: UpdateDireccionDto): Promise<Direccion> {
    const direccion = await this.obtener(clienteId, id);

    if (dto.predeterminada === true && !direccion.predeterminada) {
      await this.apagarPredeterminadaEnOtras(clienteId, id);
    }

    Object.assign(direccion, {
      ...(dto.etiqueta !== undefined ? { etiqueta: dto.etiqueta.trim() || 'Principal' } : {}),
      ...(dto.direccion !== undefined ? { direccion: dto.direccion.trim() } : {}),
      ...(dto.zona !== undefined ? { zona: dto.zona?.trim() || null } : {}),
      ...(dto.referenciasEntrega !== undefined
        ? { referenciasEntrega: dto.referenciasEntrega?.trim() || null }
        : {}),
      ...(dto.lat !== undefined ? { lat: dto.lat !== null ? String(dto.lat) : null } : {}),
      ...(dto.lng !== undefined ? { lng: dto.lng !== null ? String(dto.lng) : null } : {}),
      ...(dto.predeterminada !== undefined ? { predeterminada: dto.predeterminada } : {}),
      ...(dto.activa !== undefined ? { activa: dto.activa } : {}),
    });

    return this.direccionesRepo.save(direccion);
  }

  async eliminar(clienteId: string, id: string): Promise<void> {
    const direccion = await this.obtener(clienteId, id);
    const eraPredeterminada = direccion.predeterminada;

    // No se bloquea el borrado por pedidos asociados: la FK en pedidos
    // usa ON DELETE SET NULL, y el pedido ya guarda su propio snapshot de
    // texto/coordenadas, asi que no pierde informacion al borrarse la
    // direccion original.
    await this.direccionesRepo.remove(direccion);

    // Si se borro la predeterminada y quedan otras direcciones activas,
    // promovemos la mas antigua para que el cliente nunca se quede sin
    // una direccion predeterminada mientras tenga alguna disponible.
    if (eraPredeterminada) {
      const siguiente = await this.direccionesRepo.findOne({
        where: { clienteId, activa: true },
        order: { creadoEn: 'ASC' },
      });
      if (siguiente) {
        siguiente.predeterminada = true;
        await this.direccionesRepo.save(siguiente);
      }
    }
  }
}
