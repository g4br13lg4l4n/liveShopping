import { Entity, Column, OneToMany } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity.js';
import type { Producto } from '../../productos/entities/producto.entity.js';

/**
 * Catalogo de proveedores (antes: texto libre en cada producto, que
 * invitaba a tener "Amazon", "amazon" y "AMZN" como si fueran distintos).
 * El nombre es unico sin distinguir mayusculas.
 */
@Entity('proveedores')
export class Proveedor extends BaseEntity {
  @Column({ type: 'varchar', length: 120 })
  nombre!: string;

  /** Notas libres: link de la tienda, tiempos de entrega, contacto, etc. */
  @Column({ type: 'text', nullable: true })
  notas!: string | null;

  /** Permite ocultar un proveedor del catalogo sin borrarlo (y sin perder
   * los productos que ya lo referencian). */
  @Column({ type: 'boolean', default: true })
  activo!: boolean;

  @OneToMany('Producto', (producto: Producto) => producto.proveedor)
  productos!: Producto[];
}
