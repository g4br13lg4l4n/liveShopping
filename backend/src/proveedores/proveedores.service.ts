import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Proveedor } from './entities/proveedor.entity.js';
import { CreateProveedorDto } from './dto/create-proveedor.dto.js';
import { UpdateProveedorDto } from './dto/update-proveedor.dto.js';
import { Producto } from '../productos/entities/producto.entity.js';

@Injectable()
export class ProveedoresService {
  constructor(
    @InjectRepository(Proveedor)
    private readonly proveedoresRepo: Repository<Proveedor>,
    // Repositorio de Producto solo para el chequeo de "tiene productos
    // asociados" al borrar, sin importar ProductosModule completo (mismo
    // motivo que en EstadosProductoService: evitar un ciclo entre modulos).
    @InjectRepository(Producto)
    private readonly productosRepo: Repository<Producto>,
  ) {}

  async listar(): Promise<Proveedor[]> {
    return this.proveedoresRepo.find({ order: { nombre: 'ASC' } });
  }

  async obtenerPorId(id: string): Promise<Proveedor> {
    const proveedor = await this.proveedoresRepo.findOne({ where: { id } });
    if (!proveedor) throw new NotFoundException('Proveedor no encontrado');
    return proveedor;
  }

  private async validarNombreUnico(nombre: string, ignorarId?: string): Promise<void> {
    const existente = await this.proveedoresRepo
      .createQueryBuilder('p')
      .where('lower(p.nombre) = lower(:nombre)', { nombre: nombre.trim() })
      .getOne();
    if (existente && existente.id !== ignorarId) {
      throw new ConflictException(`Ya existe un proveedor "${nombre}"`);
    }
  }

  async crear(dto: CreateProveedorDto): Promise<Proveedor> {
    await this.validarNombreUnico(dto.nombre);

    const proveedor = this.proveedoresRepo.create({
      nombre: dto.nombre.trim(),
      notas: dto.notas?.trim() || null,
      activo: dto.activo ?? true,
    });
    return this.proveedoresRepo.save(proveedor);
  }

  async actualizar(id: string, dto: UpdateProveedorDto): Promise<Proveedor> {
    const proveedor = await this.obtenerPorId(id);

    if (dto.nombre !== undefined && dto.nombre.trim().toLowerCase() !== proveedor.nombre.toLowerCase()) {
      await this.validarNombreUnico(dto.nombre, id);
    }

    Object.assign(proveedor, {
      ...(dto.nombre !== undefined ? { nombre: dto.nombre.trim() } : {}),
      ...(dto.notas !== undefined ? { notas: dto.notas?.trim() || null } : {}),
      ...(dto.activo !== undefined ? { activo: dto.activo } : {}),
    });

    return this.proveedoresRepo.save(proveedor);
  }

  async eliminar(id: string): Promise<void> {
    const proveedor = await this.obtenerPorId(id);

    // Se bloquea en vez de dejar los productos sin proveedor en silencio.
    // Para dejar de usar un proveedor sin perder el historial, esta la
    // bandera `activo` (lo oculta del catalogo).
    const productosAsociados = await this.productosRepo.count({ where: { proveedorId: id } });
    if (productosAsociados > 0) {
      throw new ConflictException(
        'Este proveedor tiene productos asociados; reasigna esos productos o marcalo como oculto en vez de borrarlo',
      );
    }

    await this.proveedoresRepo.remove(proveedor);
  }
}
