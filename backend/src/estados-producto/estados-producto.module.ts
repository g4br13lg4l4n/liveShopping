import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EstadoProducto } from './entities/estado-producto.entity.js';
import { Producto } from '../productos/entities/producto.entity.js';
import { EstadosProductoService } from './estados-producto.service.js';
import { EstadosProductoController } from './estados-producto.controller.js';

@Module({
  // Se registra tambien el repositorio de Producto (solo para el chequeo
  // de "tiene productos asociados" al borrar) sin importar ProductosModule
  // completo, para no crear un ciclo entre modulos.
  imports: [TypeOrmModule.forFeature([EstadoProducto, Producto])],
  controllers: [EstadosProductoController],
  providers: [EstadosProductoService],
  exports: [EstadosProductoService],
})
export class EstadosProductoModule {}
