import { SetMetadata } from '@nestjs/common';
import { Rol } from '../enums/rol.enum.js';

export const ROLES_KEY = 'roles';
/** Marca un endpoint como restringido a ciertos roles. Usar junto a RolesGuard. */
export const Roles = (...roles: Rol[]) => SetMetadata(ROLES_KEY, roles);
