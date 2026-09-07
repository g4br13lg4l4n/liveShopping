import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Cliente } from './entities/cliente.entity.js';
import { ClientesService } from './clientes.service.js';
import { ClientesController } from './clientes.controller.js';
import { DireccionesModule } from '../direcciones/direcciones.module.js';

@Module({
  // DireccionesModule para poder sembrar/consultar el historial de
  // direcciones de un cliente (nuevo modulo, ver `direcciones/`).
  imports: [TypeOrmModule.forFeature([Cliente]), DireccionesModule],
  controllers: [ClientesController],
  providers: [ClientesService],
  exports: [ClientesService],
})
export class ClientesModule {}
