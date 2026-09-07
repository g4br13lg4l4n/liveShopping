import { Entity, Column, ManyToOne, OneToMany, JoinColumn, Generated } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity.js';
import { CanalVenta } from '../enums/canal-venta.enum.js';
import { EstadoPedido } from '../enums/estado-pedido.enum.js';
import { TipoEntrega, EstadoEntrega } from '../enums/tipo-entrega.enum.js';
import type { Cliente } from '../../clientes/entities/cliente.entity.js';
import type { Live } from '../../lives/entities/live.entity.js';
import type { PedidoItem } from './pedido-item.entity.js';
import type { Pago } from '../../pagos/entities/pago.entity.js';
import type { Direccion } from '../../direcciones/entities/direccion.entity.js';

@Entity('pedidos')
export class Pedido extends BaseEntity {
  /** Folio humano legible (PED-1, PED-2, ...), no expone volumen real via el UUID. */
  @Generated('increment')
  @Column({ type: 'int', unique: true })
  numero!: number;

  @ManyToOne('Cliente', (cliente: Cliente) => cliente.pedidos, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'cliente_id' })
  cliente!: Cliente;

  @Column({ name: 'cliente_id' })
  clienteId!: string;

  @ManyToOne('Live', (live: Live) => live.pedidos, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'live_id' })
  live!: Live | null;

  @Column({ name: 'live_id', nullable: true })
  liveId!: string | null;

  @Column({ type: 'enum', enum: CanalVenta, default: CanalVenta.OTRO })
  canal!: CanalVenta;

  @OneToMany('PedidoItem', (item: PedidoItem) => item.pedido, { cascade: true })
  items!: PedidoItem[];

  @OneToMany('Pago', (pago: Pago) => pago.pedido)
  pagos!: Pago[];

  /** Descuento total en monto absoluto aplicado sobre el pedido completo. */
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  descuento!: string;

  @Column({ type: 'enum', enum: EstadoPedido, default: EstadoPedido.APARTADO })
  estado!: EstadoPedido;

  /** Incidencia (producto danado, cliente no localizado, etc.), independiente del estado. */
  @Column({ type: 'boolean', default: false })
  problema!: boolean;

  @Column({ name: 'problema_detalle', type: 'text', nullable: true })
  problemaDetalle!: string | null;

  // --- Entrega (1:1 con el pedido; no amerita tabla aparte) ---
  @Column({ name: 'tipo_entrega', type: 'enum', enum: TipoEntrega, nullable: true })
  tipoEntrega!: TipoEntrega | null;

  // Direccion del historial elegida para este pedido (opcional: puede
  // venir solo de texto, sin ligar a una fila del historial). ON DELETE
  // SET NULL: si se borra esa direccion despues, el pedido conserva su
  // propio snapshot (direccionEntrega/zonaEntrega/lat/lngEntrega) intacto.
  @ManyToOne('Direccion', (direccion: Direccion) => direccion.pedidos, {
    onDelete: 'SET NULL',
    nullable: true,
  })
  @JoinColumn({ name: 'direccion_id' })
  direccion!: Direccion | null;

  @Column({ name: 'direccion_id', type: 'uuid', nullable: true })
  direccionId!: string | null;

  /** Snapshot de texto/coordenadas al momento del pedido (independiente
   * de la Direccion original: sigue siendo correcto aunque esta se edite
   * o se borre despues). */
  @Column({ name: 'direccion_entrega', type: 'varchar', length: 255, nullable: true })
  direccionEntrega!: string | null;

  @Column({ name: 'zona_entrega', type: 'varchar', length: 100, nullable: true })
  zonaEntrega!: string | null;

  @Column({ name: 'lat_entrega', type: 'numeric', precision: 10, scale: 7, nullable: true })
  latEntrega!: string | null;

  @Column({ name: 'lng_entrega', type: 'numeric', precision: 10, scale: 7, nullable: true })
  lngEntrega!: string | null;

  @Column({ name: 'costo_envio', type: 'numeric', precision: 12, scale: 2, default: 0 })
  costoEnvio!: string;

  @Column({ name: 'responsable_entrega', type: 'varchar', length: 120, nullable: true })
  responsableEntrega!: string | null;

  @Column({ name: 'fecha_programada', type: 'date', nullable: true })
  fechaProgramada!: string | null;

  @Column({
    name: 'estado_entrega',
    type: 'enum',
    enum: EstadoEntrega,
    default: EstadoEntrega.POR_PREPARAR,
  })
  estadoEntrega!: EstadoEntrega;

  @Column({ type: 'text', nullable: true })
  notas!: string | null;
}
