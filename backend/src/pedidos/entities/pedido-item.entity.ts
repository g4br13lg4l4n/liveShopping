import { Entity, Column, ManyToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity.js';
import type { Pedido } from './pedido.entity.js';
import type { Producto } from '../../productos/entities/producto.entity.js';

@Entity('pedido_items')
export class PedidoItem extends BaseEntity {
  @ManyToOne('Pedido', (pedido: Pedido) => pedido.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'pedido_id' })
  pedido!: Pedido;

  @Column({ name: 'pedido_id' })
  pedidoId!: string;

  @ManyToOne('Producto', (producto: Producto) => producto.items, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'producto_id' })
  producto!: Producto;

  @Column({ name: 'producto_id' })
  productoId!: string;

  @Column({ type: 'int' })
  cantidad!: number;

  /** Precio real al que se vendio esta unidad en este pedido (no el sugerido). */
  @Column({ name: 'precio_unitario_vendido', type: 'numeric', precision: 12, scale: 2 })
  precioUnitarioVendido!: string;

  // --- Snapshot de costos del producto AL MOMENTO DE LA VENTA. Se copian
  // aqui para que el reporte de ganancia historico no cambie si despues
  // se edita el costo/comision del producto en el catalogo. ---
  @Column({ name: 'costo_unitario_snapshot', type: 'numeric', precision: 12, scale: 2 })
  costoUnitarioSnapshot!: string;

  @Column({ name: 'empaque_snapshot', type: 'numeric', precision: 12, scale: 2, default: 0 })
  empaqueSnapshot!: string;

  @Column({ name: 'envio_snapshot', type: 'numeric', precision: 12, scale: 2, default: 0 })
  envioSnapshot!: string;

  @Column({ name: 'comision_pct_snapshot', type: 'numeric', precision: 5, scale: 4, default: 0 })
  comisionPctSnapshot!: string;

  @Column({ name: 'merma_pct_snapshot', type: 'numeric', precision: 5, scale: 4, default: 0 })
  mermaPctSnapshot!: string;
}
