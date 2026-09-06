import { Entity, Column, ManyToOne, JoinColumn } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity.js';
import { MetodoPago } from '../enums/metodo-pago.enum.js';
import type { Pedido } from '../../pedidos/entities/pedido.entity.js';

@Entity('pagos')
export class Pago extends BaseEntity {
  @ManyToOne('Pedido', (pedido: Pedido) => pedido.pagos, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'pedido_id' })
  pedido!: Pedido;

  @Column({ name: 'pedido_id' })
  pedidoId!: string;

  @Column({ type: 'enum', enum: MetodoPago })
  metodo!: MetodoPago;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  monto!: string;

  /** URL o referencia a comprobante (captura de transferencia, folio de link de pago, etc). */
  @Column({ name: 'evidencia_url', type: 'varchar', length: 500, nullable: true })
  evidenciaUrl!: string | null;

  @Column({ name: 'fecha_limite', type: 'date', nullable: true })
  fechaLimite!: string | null;

  @Column({ type: 'boolean', default: false })
  reembolsado!: boolean;

  @Column({ type: 'text', nullable: true })
  notas!: string | null;
}
