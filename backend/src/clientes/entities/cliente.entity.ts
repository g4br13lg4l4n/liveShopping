import { Entity, Column, Index, OneToMany } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity.js';
import type { Pedido } from '../../pedidos/entities/pedido.entity.js';

@Entity('clientes')
export class Cliente extends BaseEntity {
  @Column({ type: 'varchar', length: 150 })
  nombre!: string;

  @Index()
  @Column({ type: 'varchar', length: 30, nullable: true })
  telefono!: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  zona!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  direccion!: string | null;

  @Column({ name: 'referencias_entrega', type: 'text', nullable: true })
  referenciasEntrega!: string | null;

  /** Preferencias, incidencias, "cliente frecuente", etc. Texto libre. */
  @Column({ type: 'text', nullable: true })
  notas!: string | null;

  @OneToMany('Pedido', (pedido: Pedido) => pedido.cliente)
  pedidos!: Pedido[];
}
