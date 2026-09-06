import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Usuario } from './entities/usuario.entity.js';

@Injectable()
export class UsuariosService {
  constructor(
    @InjectRepository(Usuario)
    private readonly usuariosRepo: Repository<Usuario>,
  ) {}

  findByEmail(email: string): Promise<Usuario | null> {
    return this.usuariosRepo.findOne({ where: { email: email.toLowerCase() } });
  }

  findById(id: string): Promise<Usuario | null> {
    return this.usuariosRepo.findOne({ where: { id } });
  }

  async setRefreshTokenHash(id: string, refreshTokenHash: string | null): Promise<void> {
    await this.usuariosRepo.update({ id }, { refreshTokenHash });
  }

  async crear(datos: {
    nombre: string;
    email: string;
    passwordHash: string;
    rol: Usuario['rol'];
  }): Promise<Usuario> {
    const usuario = this.usuariosRepo.create({
      ...datos,
      email: datos.email.toLowerCase(),
    });
    return this.usuariosRepo.save(usuario);
  }

  async existeAlguno(): Promise<boolean> {
    const count = await this.usuariosRepo.count();
    return count > 0;
  }
}
