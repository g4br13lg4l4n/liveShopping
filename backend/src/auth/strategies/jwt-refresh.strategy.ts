import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { Strategy } from 'passport-jwt';
import type { Request } from 'express';
import * as argon2 from 'argon2';
import { UsuariosService } from '../../usuarios/usuarios.service.js';
import type { JwtPayload } from '../types/auth-tokens.type.js';

function extractRefreshTokenFromCookie(req: Request): string | null {
  return req?.signedCookies?.refresh_token ?? null;
}

@Injectable()
export class JwtRefreshStrategy extends PassportStrategy(Strategy, 'jwt-refresh') {
  constructor(
    configService: ConfigService,
    private readonly usuariosService: UsuariosService,
  ) {
    super({
      jwtFromRequest: extractRefreshTokenFromCookie,
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('jwt.refreshSecret'),
      passReqToCallback: true,
    });
  }

  async validate(req: Request, payload: JwtPayload) {
    const usuario = await this.usuariosService.findById(payload.sub);
    const refreshToken = extractRefreshTokenFromCookie(req);

    if (!usuario || !usuario.activo || !usuario.refreshTokenHash || !refreshToken) {
      throw new UnauthorizedException('Sesion invalida, inicia sesion de nuevo');
    }

    const coincide = await argon2.verify(usuario.refreshTokenHash, refreshToken);
    if (!coincide) {
      // El hash guardado no coincide: token viejo/robado siendo reutilizado.
      // Se revoca la sesion por completo como medida de contencion.
      await this.usuariosService.setRefreshTokenHash(usuario.id, null);
      throw new UnauthorizedException('Sesion invalida, inicia sesion de nuevo');
    }

    return {
      id: usuario.id,
      email: usuario.email,
      nombre: usuario.nombre,
      rol: usuario.rol,
    };
  }
}
