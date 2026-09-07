import { Entity, Column, Index, OneToMany } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity.js';
import type { Pedido } from '../../pedidos/entities/pedido.entity.js';
import type { Direccion } from '../../direcciones/entities/direccion.entity.js';

@Entity('clientes')
export class Cliente extends BaseEntity {
  @Column({ type: 'varchar', length: 150 })
  nombre!: string;

  @Index()
  @Column({ type: 'varchar', length: 30, nullable: true })
  telefono!: string | null;

  /** Preferencias, incidencias, "cliente frecuente", etc. Texto libre. */
  @Column({ type: 'text', nullable: true })
  notas!: string | null;

  @OneToMany('Pedido', (pedido: Pedido) => pedido.cliente)
  pedidos!: Pedido[];

  // Historial de direcciones de entrega (antes: zona/direccion/
  // referenciasEntrega sueltas aqui mismo). Ver modulo `direcciones`.
  @OneToMany('Direccion', (direccion: Direccion) => direccion.cliente)
  direcciones!: Direccion[];
}
