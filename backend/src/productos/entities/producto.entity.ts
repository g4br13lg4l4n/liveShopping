import { Entity, Column, Index, OneToMany, ManyToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity.js';
import type { PedidoItem } from '../../pedidos/entities/pedido-item.entity.js';
import type { Categoria } from '../../categorias/entities/categoria.entity.js';
import type { EstadoProducto } from '../../estados-producto/entities/estado-producto.entity.js';
import type { Proveedor } from '../../proveedores/entities/proveedor.entity.js';

@Entity('productos')
export class Producto extends BaseEntity {
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 40 })
  sku!: string;

  @Column({ type: 'varchar', length: 150 })
  nombre!: string;

  // Catalogo de categorias/subcategorias (modulo `categorias`), en vez de
  // texto libre: evita categorias duplicadas y permite filtrar el catalogo
  // de forma confiable. Ver CategoriasService.
  @ManyToOne('Categoria', (categoria: Categoria) => categoria.productos, {
    onDelete: 'RESTRICT',
    nullable: true,
  })
  @JoinColumn({ name: 'categoria_id' })
  categoria!: Categoria | null;

  @Column({ name: 'categoria_id', type: 'uuid', nullable: true })
  categoriaId!: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  temporada!: string | null;

  @Column({ name: 'costo_unitario', type: 'numeric', precision: 12, scale: 2 })
  costoUnitario!: string;

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  empaque!: string;

  @Column({ name: 'envio', type: 'numeric', precision: 12, scale: 2, default: 0 })
  envio!: string;

  @Column({ name: 'comision_pct', type: 'numeric', precision: 5, scale: 4, default: 0 })
  comisionPct!: string;

  @Column({ name: 'descuento_esperado_pct', type: 'numeric', precision: 5, scale: 4, default: 0 })
  descuentoEsperadoPct!: string;

  @Column({ name: 'merma_pct', type: 'numeric', precision: 5, scale: 4, default: 0 })
  mermaPct!: string;

  @Column({ name: 'margen_objetivo_pct', type: 'numeric', precision: 5, scale: 4, default: 0.5 })
  margenObjetivoPct!: string;

  /**
   * Ultimo precio sugerido calculado por el filtro financiero. Es una
   * foto de referencia para el operador durante el live; el precio y
   * margen REALES de cada venta se guardan por separado en pedido_item
   * (nunca se recalculan a partir de este campo).
   */
  @Column({ name: 'precio_sugerido', type: 'numeric', precision: 12, scale: 2, nullable: true })
  precioSugerido!: string | null;

  @Column({ name: 'stock_disponible', type: 'int', default: 0 })
  stockDisponible!: number;

  @ManyToOne('Proveedor', (proveedor: Proveedor) => proveedor.productos, {
    onDelete: 'SET NULL',
    nullable: true,
  })
  @JoinColumn({ name: 'proveedor_id' })
  proveedor!: Proveedor | null;

  @Column({ name: 'proveedor_id', type: 'uuid', nullable: true })
  proveedorId!: string | null;

  @Column({ name: 'foto_url', type: 'varchar', length: 500, nullable: true })
  fotoUrl!: string | null;

  // Catalogo de estados de producto (modulo `estados-producto`), en vez de
  // un enum fijo: permite crear/renombrar estados propios. Las banderas de
  // negocio (disponibleParaVenta, bloqueaVenta, esEstadoAgotado,
  // predeterminado) viven en EstadoProducto, no aqui.
  @ManyToOne('EstadoProducto', (estado: EstadoProducto) => estado.productos, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'estado_id' })
  estado!: EstadoProducto;

  @Column({ name: 'estado_id', type: 'uuid' })
  estadoId!: string;

  @OneToMany('PedidoItem', (item: PedidoItem) => item.producto)
  items!: PedidoItem[];
}
