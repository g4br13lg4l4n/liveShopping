import { Entity, Column, ManyToMany, JoinTable, OneToMany } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity.js';
import { PlataformaLive } from '../enums/plataforma-live.enum.js';
import { EstadoLive } from '../enums/estado-live.enum.js';
import type { Producto } from '../../productos/entities/producto.entity.js';
import type { Pedido } from '../../pedidos/entities/pedido.entity.js';

@Entity('lives')
export class Live extends BaseEntity {
  @Column({ type: 'timestamptz' })
  fecha!: Date;

  @Column({ type: 'enum', enum: PlataformaLive })
  plataforma!: PlataformaLive;

  @ManyToMany('Producto')
  @JoinTable({
    name: 'live_productos_mostrados',
    joinColumn: { name: 'live_id' },
    inverseJoinColumn: { name: 'producto_id' },
  })
  productosMostrados!: Producto[];

  @OneToMany('Pedido', (pedido: Pedido) => pedido.live)
  pedidos!: Pedido[];

  /** Comentarios utiles para el siguiente live (que funciono, que no, feedback de clientes). */
  @Column({ type: 'text', nullable: true })
  comentarios!: string | null;

  @Column({ type: 'boolean', default: true })
  activo!: boolean;

  @Column({ type: 'enum', enum: EstadoLive, default: EstadoLive.PLANEADO })
  estado!: EstadoLive;

  @Column({ name: 'iniciado_en', type: 'timestamptz', nullable: true })
  iniciadoEn!: Date | null;

  @Column({ name: 'finalizado_en', type: 'timestamptz', nullable: true })
  finalizadoEn!: Date | null;
}
