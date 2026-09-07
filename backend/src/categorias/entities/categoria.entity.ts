import { Entity, Column, ManyToOne, OneToMany, JoinColumn } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity.js';
import type { Producto } from '../../productos/entities/producto.entity.js';

/**
 * Catalogo de categorias de producto, estilo ecommerce: categorias raiz y,
 * opcionalmente, subcategorias (un solo nivel de anidamiento, ver
 * CategoriasService). Reemplaza el campo de texto libre que tenia
 * `Producto.categoria`, para evitar categorias duplicadas/mal escritas y
 * permitir filtrar el catalogo de forma confiable.
 */
@Entity('categorias')
export class Categoria extends BaseEntity {
  @Column({ type: 'varchar', length: 80 })
  nombre!: string;

  @ManyToOne('Categoria', (categoria: Categoria) => categoria.subcategorias, {
    onDelete: 'RESTRICT',
    nullable: true,
  })
  @JoinColumn({ name: 'categoria_padre_id' })
  categoriaPadre!: Categoria | null;

  @Column({ name: 'categoria_padre_id', type: 'uuid', nullable: true })
  categoriaPadreId!: string | null;

  @OneToMany('Categoria', (categoria: Categoria) => categoria.categoriaPadre)
  subcategorias!: Categoria[];

  /** Permite ocultar una categoria del catalogo sin borrarla (y sin perder
   * los productos que ya la usan). */
  @Column({ type: 'boolean', default: true })
  activa!: boolean;

  @OneToMany('Producto', (producto: Producto) => producto.categoria)
  productos!: Producto[];
}
