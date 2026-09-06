import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import { UsuariosService } from '../usuarios/usuarios.service.js';
import type { AuthenticatedUser, AuthTokens, JwtPayload } from './types/auth-tokens.type.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly usuariosService: UsuariosService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async validarCredenciales(email: string, password: string): Promise<AuthenticatedUser> {
    const usuario = await this.usuariosService.findByEmail(email);
    if (!usuario || !usuario.activo) {
      throw new UnauthorizedException('Correo o contrasena incorrectos');
    }

    const passwordValida = await argon2.verify(usuario.passwordHash, password);
    if (!passwordValida) {
      throw new UnauthorizedException('Correo o contrasena incorrectos');
    }

    return {
      id: usuario.id,
      email: usuario.email,
      nombre: usuario.nombre,
      rol: usuario.rol,
    };
  }

  async emitirTokens(usuario: AuthenticatedUser): Promise<AuthTokens> {
    const payload: JwtPayload = {
      sub: usuario.id,
      email: usuario.email,
      nombre: usuario.nombre,
      rol: usuario.rol,
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.configService.getOrThrow('jwt.accessSecret'),
        expiresIn: this.configService.getOrThrow('jwt.accessExpiresIn'),
      }),
      this.jwtService.signAsync(payload, {
        secret: this.configService.getOrThrow('jwt.refreshSecret'),
        expiresIn: this.configService.getOrThrow('jwt.refreshExpiresIn'),
      }),
    ]);

    // Solo se guarda el HASH del refresh token, nunca el token en claro,
    // para que una fuga de la base de datos no permita suplantar sesiones.
    const refreshTokenHash = await argon2.hash(refreshToken);
    await this.usuariosService.setRefreshTokenHash(usuario.id, refreshTokenHash);

    return { accessToken, refreshToken };
  }

  async rotarRefreshToken(usuario: AuthenticatedUser): Promise<AuthTokens> {
    return this.emitirTokens(usuario);
  }

  async cerrarSesion(usuarioId: string): Promise<void> {
    await this.usuariosService.setRefreshTokenHash(usuarioId, null);
  }
}
