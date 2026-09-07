import { Entity, Column, OneToMany } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity.js';
import type { Producto } from '../../productos/entities/producto.entity.js';

/** Colores de chip disponibles para pintar un estado en la UI (cosmetico). */
export const COLORES_ESTADO_PRODUCTO = ['good', 'warn', 'bad', 'muted'] as const;
export type ColorEstadoProducto = (typeof COLORES_ESTADO_PRODUCTO)[number];

/**
 * Catalogo de estados de producto (antes un enum fijo: prueba/activo/
 * agotado/descartado). Reemplaza el enum para permitir crear/renombrar
 * estados propios, con flags que preservan la logica de negocio que antes
 * dependia de comparar contra esos 4 valores fijos:
 *
 * - disponibleParaVenta: el producto aparece al armar un pedido (antes:
 *   `estado === 'activo'`).
 * - bloqueaVenta: no se puede vender un producto en este estado (antes:
 *   `estado === 'descartado'`).
 * - esEstadoAgotado: a que estado se cambia automaticamente un producto
 *   cuando su stock llega a 0 (antes: se asignaba 'agotado' a mano). Solo
 *   un estado del catalogo puede tener esta bandera a la vez.
 * - predeterminado: estado que recibe un producto nuevo si no se indica
 *   uno (antes: 'prueba'). Solo un estado del catalogo puede tener esta
 *   bandera a la vez.
 */
@Entity('estados_producto')
export class EstadoProducto extends BaseEntity {
  @Column({ type: 'varchar', length: 60 })
  nombre!: string;

  @Column({ type: 'varchar', length: 10, default: 'muted' })
  color!: ColorEstadoProducto;

  @Column({ name: 'disponible_para_venta', type: 'boolean', default: false })
  disponibleParaVenta!: boolean;

  @Column({ name: 'bloquea_venta', type: 'boolean', default: false })
  bloqueaVenta!: boolean;

  @Column({ name: 'es_estado_agotado', type: 'boolean', default: false })
  esEstadoAgotado!: boolean;

  @Column({ type: 'boolean', default: false })
  predeterminado!: boolean;

  /** Permite ocultar un estado del catalogo sin borrarlo (y sin perder los
   * productos que ya lo usan). */
  @Column({ type: 'boolean', default: true })
  activo!: boolean;

  @OneToMany('Producto', (producto: Producto) => producto.estado)
  productos!: Producto[];
}
