import { Entity, Column, Index } from 'typeorm';
import { BaseEntity } from '../../common/entities/base.entity.js';
import { Rol } from '../../common/enums/rol.enum.js';

@Entity('usuarios')
export class Usuario extends BaseEntity {
  @Column({ type: 'varchar', length: 120 })
  nombre!: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 180 })
  email!: string;

  /** Nunca se serializa: se excluye a mano en AuthService antes de devolver el usuario. */
  @Column({ name: 'password_hash', type: 'varchar', length: 255 })
  passwordHash!: string;

  @Column({ type: 'enum', enum: Rol, default: Rol.OPERADOR })
  rol!: Rol;

  @Column({ type: 'boolean', default: true })
  activo!: boolean;

  /**
   * Hash del refresh token vigente (nunca el token en claro). Permite
   * revocar sesiones (logout real) y detectar reuso de un refresh token
   * robado: si no coincide, se rechaza y se puede forzar reautenticacion.
   */
  @Column({ name: 'refresh_token_hash', type: 'varchar', length: 255, nullable: true })
  refreshTokenHash!: string | null;
}
