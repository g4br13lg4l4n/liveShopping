import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EstadoProducto } from './entities/estado-producto.entity.js';
import { CreateEstadoProductoDto } from './dto/create-estado-producto.dto.js';
import { UpdateEstadoProductoDto } from './dto/update-estado-producto.dto.js';
import { Producto } from '../productos/entities/producto.entity.js';

@Injectable()
export class EstadosProductoService {
  constructor(
    @InjectRepository(EstadoProducto)
    private readonly estadosRepo: Repository<EstadoProducto>,
    // Repositorio de Producto solo para el chequeo de "tiene productos
    // asociados" al borrar (mismo motivo que en CategoriasService: evitar
    // una dependencia circular entre modulos).
    @InjectRepository(Producto)
    private readonly productosRepo: Repository<Producto>,
  ) {}

  async listar(): Promise<EstadoProducto[]> {
    return this.estadosRepo.find({ order: { nombre: 'ASC' } });
  }

  async obtenerPorId(id: string): Promise<EstadoProducto> {
    const estado = await this.estadosRepo.findOne({ where: { id } });
    if (!estado) throw new NotFoundException('Estado de producto no encontrado');
    return estado;
  }

  /** Estado que recibe un producto nuevo si no se indica uno explicitamente. */
  async obtenerPredeterminado(): Promise<EstadoProducto> {
    const estado = await this.estadosRepo.findOne({ where: { predeterminado: true } });
    if (!estado) {
      throw new NotFoundException(
        'No hay un estado predeterminado configurado en el catalogo de estados de producto',
      );
    }
    return estado;
  }

  /** Estado al que se cambia automaticamente un producto cuando su stock
   * llega a 0. Puede no haber ninguno configurado (no es un error). */
  async obtenerEstadoAgotado(): Promise<EstadoProducto | null> {
    return this.estadosRepo.findOne({ where: { esEstadoAgotado: true } });
  }

  private async validarNombreUnico(nombre: string, ignorarId?: string): Promise<void> {
    const existente = await this.estadosRepo
      .createQueryBuilder('e')
      .where('lower(e.nombre) = lower(:nombre)', { nombre: nombre.trim() })
      .getOne();
    if (existente && existente.id !== ignorarId) {
      throw new ConflictException(`Ya existe un estado "${nombre}"`);
    }
  }

  /**
   * predeterminado y esEstadoAgotado son banderas de "una sola a la vez"
   * (hay un indice unico parcial en la base que lo obliga). Antes de
   * prenderla en un estado, hay que apagarla en cualquier otro que la
   * tuviera — si no, el INSERT/UPDATE que la prende choca con el indice.
   */
  private async apagarBanderaEnOtros(
    campo: 'predeterminado' | 'esEstadoAgotado',
    exceptoId?: string,
  ): Promise<void> {
    const columna = campo === 'predeterminado' ? 'predeterminado' : 'es_estado_agotado';
    const query = this.estadosRepo
      .createQueryBuilder()
      .update(EstadoProducto)
      .set({ [campo]: false })
      .where(`"${columna}" = true`);
    if (exceptoId) query.andWhere('id != :exceptoId', { exceptoId });
    await query.execute();
  }

  async crear(dto: CreateEstadoProductoDto): Promise<EstadoProducto> {
    await this.validarNombreUnico(dto.nombre);

    // Apagar la bandera en el resto ANTES de insertar la fila nueva con la
    // bandera prendida (el indice unico parcial no permite dos "true" a la
    // vez ni siquiera de forma transitoria).
    if (dto.predeterminado) await this.apagarBanderaEnOtros('predeterminado');
    if (dto.esEstadoAgotado) await this.apagarBanderaEnOtros('esEstadoAgotado');

    const estado = this.estadosRepo.create({
      nombre: dto.nombre.trim(),
      color: dto.color ?? 'muted',
      disponibleParaVenta: dto.disponibleParaVenta ?? false,
      bloqueaVenta: dto.bloqueaVenta ?? false,
      esEstadoAgotado: dto.esEstadoAgotado ?? false,
      predeterminado: dto.predeterminado ?? false,
      activo: dto.activo ?? true,
    });
    return this.estadosRepo.save(estado);
  }

  async actualizar(id: string, dto: UpdateEstadoProductoDto): Promise<EstadoProducto> {
    const estado = await this.obtenerPorId(id);

    if (dto.nombre !== undefined && dto.nombre.trim().toLowerCase() !== estado.nombre.toLowerCase()) {
      await this.validarNombreUnico(dto.nombre, id);
    }

    if (dto.predeterminado === true && !estado.predeterminado) {
      await this.apagarBanderaEnOtros('predeterminado', id);
    }
    if (dto.esEstadoAgotado === true && !estado.esEstadoAgotado) {
      await this.apagarBanderaEnOtros('esEstadoAgotado', id);
    }

    Object.assign(estado, {
      ...(dto.nombre !== undefined ? { nombre: dto.nombre.trim() } : {}),
      ...(dto.color !== undefined ? { color: dto.color } : {}),
      ...(dto.disponibleParaVenta !== undefined ? { disponibleParaVenta: dto.disponibleParaVenta } : {}),
      ...(dto.bloqueaVenta !== undefined ? { bloqueaVenta: dto.bloqueaVenta } : {}),
      ...(dto.esEstadoAgotado !== undefined ? { esEstadoAgotado: dto.esEstadoAgotado } : {}),
      ...(dto.predeterminado !== undefined ? { predeterminado: dto.predeterminado } : {}),
      ...(dto.activo !== undefined ? { activo: dto.activo } : {}),
    });

    return this.estadosRepo.save(estado);
  }

  async eliminar(id: string): Promise<void> {
    const estado = await this.obtenerPorId(id);

    const productosAsociados = await this.productosRepo.count({ where: { estadoId: id } });
    if (productosAsociados > 0) {
      throw new ConflictException(
        'Este estado tiene productos asociados; reasigna esos productos a otro estado antes de borrarlo',
      );
    }

    await this.estadosRepo.remove(estado);
  }
}
