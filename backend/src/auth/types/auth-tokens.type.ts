import type { Rol } from '../../common/enums/rol.enum.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  nombre: string;
  rol: Rol;
}

export interface JwtPayload {
  sub: string;
  email: string;
  nombre: string;
  rol: Rol;
}

export interface AuthTokens {
  accessToken: string;
  /** El refresh token va en cookie httpOnly; se devuelve aqui solo para uso interno del servicio. */
  refreshToken: string;
}
