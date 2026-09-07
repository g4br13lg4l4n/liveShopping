import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Categoria } from './entities/categoria.entity.js';
import { CreateCategoriaDto } from './dto/create-categoria.dto.js';
import { UpdateCategoriaDto } from './dto/update-categoria.dto.js';
import { Producto } from '../productos/entities/producto.entity.js';

export interface CategoriaArbol extends Categoria {
  subcategorias: CategoriaArbol[];
}

@Injectable()
export class CategoriasService {
  constructor(
    @InjectRepository(Categoria)
    private readonly categoriasRepo: Repository<Categoria>,
    // Se inyecta el repositorio de Producto (no ProductosService) para
    // evitar una dependencia circular entre modulos: ProductosModule ya
    // depende de CategoriasModule para filtrar por categoria/subcategoria.
    @InjectRepository(Producto)
    private readonly productosRepo: Repository<Producto>,
  ) {}

  /** Catalogo completo (categorias raiz con sus subcategorias anidadas),
   * pensado para pintar un arbol/select agrupado en el frontend. */
  async listarArbol(): Promise<CategoriaArbol[]> {
    const todas = await this.categoriasRepo.find({ order: { nombre: 'ASC' } });
    const porId = new Map<string, CategoriaArbol>(
      todas.map((c) => [c.id, { ...c, subcategorias: [] }]),
    );
    const raices: CategoriaArbol[] = [];
    for (const categoria of porId.values()) {
      if (categoria.categoriaPadreId) {
        porId.get(categoria.categoriaPadreId)?.subcategorias.push(categoria);
      } else {
        raices.push(categoria);
      }
    }
    return raices;
  }

  /** Listado plano (sin anidar), usado para selects simples. */
  async listar(): Promise<Categoria[]> {
    return this.categoriasRepo.find({ order: { nombre: 'ASC' } });
  }

  async obtenerPorId(id: string): Promise<Categoria> {
    const categoria = await this.categoriasRepo.findOne({ where: { id } });
    if (!categoria) throw new NotFoundException('Categoria no encontrada');
    return categoria;
  }

  /** IDs a usar al filtrar productos por esta categoria: ella misma y, si
   * es una categoria raiz, sus subcategorias directas — asi filtrar por
   * "Hogar" tambien trae productos guardados bajo "Cocina" o "Decoracion"
   * si son subcategorias de Hogar. */
  async idsParaFiltro(categoriaId: string): Promise<string[]> {
    const subcategorias = await this.categoriasRepo.find({
      where: { categoriaPadreId: categoriaId },
    });
    return [categoriaId, ...subcategorias.map((s) => s.id)];
  }

  private async validarNombreUnico(
    nombre: string,
    categoriaPadreId: string | null,
    ignorarId?: string,
  ): Promise<void> {
    const query = this.categoriasRepo
      .createQueryBuilder('c')
      .where('lower(c.nombre) = lower(:nombre)', { nombre: nombre.trim() });
    query.andWhere(
      categoriaPadreId ? 'c.categoriaPadreId = :categoriaPadreId' : 'c.categoriaPadreId IS NULL',
      categoriaPadreId ? { categoriaPadreId } : {},
    );
    const existente = await query.getOne();
    if (existente && existente.id !== ignorarId) {
      throw new ConflictException(
        categoriaPadreId
          ? `Ya existe una subcategoria "${nombre}" en esta categoria`
          : `Ya existe una categoria "${nombre}"`,
      );
    }
  }

  async crear(dto: CreateCategoriaDto): Promise<Categoria> {
    let categoriaPadre: Categoria | null = null;
    if (dto.categoriaPadreId) {
      categoriaPadre = await this.obtenerPorId(dto.categoriaPadreId);
      if (categoriaPadre.categoriaPadreId) {
        throw new BadRequestException(
          'No se permiten mas de dos niveles: una subcategoria no puede tener a su vez su propia subcategoria',
        );
      }
    }

    await this.validarNombreUnico(dto.nombre, dto.categoriaPadreId ?? null);

    const categoria = this.categoriasRepo.create({
      nombre: dto.nombre.trim(),
      categoriaPadreId: dto.categoriaPadreId ?? null,
      activa: dto.activa ?? true,
    });
    return this.categoriasRepo.save(categoria);
  }

  async actualizar(id: string, dto: UpdateCategoriaDto): Promise<Categoria> {
    const categoria = await this.obtenerPorId(id);

    const nuevoPadreId =
      dto.categoriaPadreId !== undefined ? (dto.categoriaPadreId ?? null) : categoria.categoriaPadreId;

    if (nuevoPadreId && nuevoPadreId !== categoria.categoriaPadreId) {
      if (nuevoPadreId === id) {
        throw new BadRequestException('Una categoria no puede ser su propia categoria padre');
      }
      const padre = await this.obtenerPorId(nuevoPadreId);
      if (padre.categoriaPadreId) {
        throw new BadRequestException(
          'No se permiten mas de dos niveles: una subcategoria no puede tener a su vez su propia subcategoria',
        );
      }
      const propiasSubcategorias = await this.categoriasRepo.count({
        where: { categoriaPadreId: id },
      });
      if (propiasSubcategorias > 0) {
        throw new BadRequestException(
          'Esta categoria ya tiene subcategorias propias; no puede convertirse en subcategoria de otra',
        );
      }
    }

    if (dto.nombre !== undefined || nuevoPadreId !== categoria.categoriaPadreId) {
      await this.validarNombreUnico(dto.nombre ?? categoria.nombre, nuevoPadreId, id);
    }

    Object.assign(categoria, {
      ...(dto.nombre !== undefined ? { nombre: dto.nombre.trim() } : {}),
      ...(dto.categoriaPadreId !== undefined ? { categoriaPadreId: nuevoPadreId } : {}),
      ...(dto.activa !== undefined ? { activa: dto.activa } : {}),
    });

    return this.categoriasRepo.save(categoria);
  }

  async eliminar(id: string): Promise<void> {
    const categoria = await this.obtenerPorId(id);

    const subcategorias = await this.categoriasRepo.count({ where: { categoriaPadreId: id } });
    if (subcategorias > 0) {
      throw new ConflictException(
        'Esta categoria tiene subcategorias; elimina o reubica las subcategorias antes de borrarla',
      );
    }

    const productosAsociados = await this.productosRepo.count({ where: { categoriaId: id } });
    if (productosAsociados > 0) {
      throw new ConflictException(
        'Esta categoria tiene productos asociados; reasigna esos productos a otra categoria antes de borrarla',
      );
    }

    await this.categoriasRepo.remove(categoria);
  }
}
