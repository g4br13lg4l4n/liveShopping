import { Entity, Column, ManyToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity.js';
import { EstadoProspecto } from '../enums/estado-prospecto.enum.js';
import { FuenteProspecto } from '../enums/fuente-prospecto.enum.js';
import type { Proveedor } from '../../proveedores/entities/proveedor.entity.js';
import type { Producto } from '../../productos/entities/producto.entity.js';

/**
 * Producto candidato a comprar. Vive antes del catalogo: guarda POR QUE
 * se considero (la señal de demanda y de donde salio) y si la cuenta
 * daba (costo real contra el precio que ya paga el mercado).
 */
@Entity('prospectos')
export class Prospecto extends BaseEntity {
  @Column({ type: 'varchar', length: 300 })
  nombre!: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  marca!: string | null;

  /** Codigo de barras: sirve para encontrar el producto exacto en Amazon
   * o Mercado Libre en vez de buscar por titulo. */
  @Column({ type: 'varchar', length: 60, nullable: true })
  gtin!: string | null;

  @Column({ name: 'foto_url', type: 'varchar', length: 500, nullable: true })
  fotoUrl!: string | null;

  @Column({ type: 'text', nullable: true })
  notas!: string | null;

  // --- Señal de demanda ---
  @Column({ type: 'enum', enum: FuenteProspecto, default: FuenteProspecto.OTRO })
  fuente!: FuenteProspecto;

  /** Contexto de la señal, ej. "MX · Casa y jardin · W20260817". */
  @Column({ name: 'fuente_detalle', type: 'varchar', length: 255, nullable: true })
  fuenteDetalle!: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  disponibilidad!: string | null;

  @Column({ name: 'ranking_popularidad', type: 'int', nullable: true })
  rankingPopularidad!: number | null;

  @Column({ name: 'ranking_anterior', type: 'int', nullable: true })
  rankingAnterior!: number | null;

  /** Posiciones que subio (positivo) o bajo (negativo) desde la
   * importacion anterior. Lo calcula el sistema al reimportar. */
  @Column({ name: 'cambio_ranking', type: 'int', nullable: true })
  cambioRanking!: number | null;

  @Column({ name: 'fecha_senal', type: 'date', nullable: true })
  fechaSenal!: string | null;

  // --- Lo que paga el mercado ---
  @Column({ name: 'precio_mercado_min', type: 'numeric', precision: 12, scale: 2, nullable: true })
  precioMercadoMin!: string | null;

  @Column({ name: 'precio_mercado_max', type: 'numeric', precision: 12, scale: 2, nullable: true })
  precioMercadoMax!: string | null;

  /** Precio de referencia para evaluar el margen. Al importar se siembra
   * con el minimo del intervalo (criterio conservador: es el precio con
   * el que hay que competir), pero se puede ajustar a mano. */
  @Column({ name: 'precio_mercado', type: 'numeric', precision: 12, scale: 2, nullable: true })
  precioMercado!: string | null;

  // --- Opcion de compra ---
  @ManyToOne('Proveedor', { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'proveedor_id' })
  proveedor!: Proveedor | null;

  @Column({ name: 'proveedor_id', type: 'uuid', nullable: true })
  proveedorId!: string | null;

  @Column({ name: 'url_compra', type: 'varchar', length: 500, nullable: true })
  urlCompra!: string | null;

  /** Precio del paquete tal como lo vende el proveedor (las ofertas
   * suelen ser de 3, 5 o 10 piezas). */
  @Column({ name: 'precio_paquete', type: 'numeric', precision: 12, scale: 2, nullable: true })
  precioPaquete!: string | null;

  @Column({ name: 'piezas_paquete', type: 'int', default: 1 })
  piezasPaquete!: number;

  // --- Costos estimados (mismo filtro financiero del catalogo) ---
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  empaque!: string;

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  envio!: string;

  @Column({ name: 'comision_pct', type: 'numeric', precision: 5, scale: 4, default: 0 })
  comisionPct!: string;

  @Column({ name: 'merma_pct', type: 'numeric', precision: 5, scale: 4, default: 0 })
  mermaPct!: string;

  @Column({ name: 'margen_objetivo_pct', type: 'numeric', precision: 5, scale: 4, default: 0.5 })
  margenObjetivoPct!: string;

  // --- Decision ---
  @Column({ type: 'enum', enum: EstadoProspecto, default: EstadoProspecto.DETECTADO })
  estado!: EstadoProspecto;

  @Column({ name: 'motivo_decision', type: 'text', nullable: true })
  motivoDecision!: string | null;

  /** Producto del catalogo que nacio de este prospecto (al comprarlo). */
  @ManyToOne('Producto', { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'producto_id' })
  producto!: Producto | null;

  @Column({ name: 'producto_id', type: 'uuid', nullable: true })
  productoId!: string | null;
}
