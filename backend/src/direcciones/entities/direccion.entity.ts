import { Entity, Column, ManyToOne, OneToMany, JoinColumn } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity.js';
import type { Cliente } from '../../clientes/entities/cliente.entity.js';
import type { Pedido } from '../../pedidos/entities/pedido.entity.js';

/**
 * Historial de direcciones de un cliente (antes: un solo campo de texto
 * suelto en Cliente). Permite guardar varias ("Casa", "Oficina") y
 * elegir a cual entregar cada pedido. lat/lng son opcionales: se llenan
 * cuando se ajusta el pin en el mapa (buscador + arrastre), no son
 * obligatorios para guardar una direccion de texto.
 */
@Entity('direcciones')
export class Direccion extends BaseEntity {
  @ManyToOne('Cliente', (cliente: Cliente) => cliente.direcciones, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'cliente_id' })
  cliente!: Cliente;

  @Column({ name: 'cliente_id', type: 'uuid' })
  clienteId!: string;

  @Column({ type: 'varchar', length: 60, default: 'Principal' })
  etiqueta!: string;

  @Column({ type: 'varchar', length: 255 })
  direccion!: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  zona!: string | null;

  @Column({ name: 'referencias_entrega', type: 'text', nullable: true })
  referenciasEntrega!: string | null;

  @Column({ type: 'numeric', precision: 10, scale: 7, nullable: true })
  lat!: string | null;

  @Column({ type: 'numeric', precision: 10, scale: 7, nullable: true })
  lng!: string | null;

  /** Solo una direccion puede ser la predeterminada por cliente (indice
   * unico parcial en la base, ver migracion). */
  @Column({ type: 'boolean', default: false })
  predeterminada!: boolean;

  /** Oculta una direccion vieja/invalida sin perder el historial de
   * pedidos que ya la usaron. */
  @Column({ type: 'boolean', default: true })
  activa!: boolean;

  @OneToMany('Pedido', (pedido: Pedido) => pedido.direccion)
  pedidos!: Pedido[];
}
