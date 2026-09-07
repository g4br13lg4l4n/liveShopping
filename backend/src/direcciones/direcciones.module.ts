import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Direccion } from './entities/direccion.entity.js';
import { Cliente } from '../clientes/entities/cliente.entity.js';
import { DireccionesService } from './direcciones.service.js';
import { DireccionesController } from './direcciones.controller.js';

@Module({
  // Se registra tambien el repositorio de Cliente (solo para validar que
  // el cliente exista al crear/listar direcciones) sin importar
  // ClientesModule completo, para no crear un ciclo entre modulos
  // (ClientesModule importa DireccionesModule para usar su service al
  // sembrar la primera direccion de un cliente nuevo).
  imports: [TypeOrmModule.forFeature([Direccion, Cliente])],
  controllers: [DireccionesController],
  providers: [DireccionesService],
  exports: [DireccionesService],
})
export class DireccionesModule {}
