import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Proveedor } from './entities/proveedor.entity.js';
import { Producto } from '../productos/entities/producto.entity.js';
import { ProveedoresService } from './proveedores.service.js';
import { ProveedoresController } from './proveedores.controller.js';

@Module({
  // Se registra tambien el repositorio de Producto (solo para el chequeo
  // de "tiene productos asociados" al borrar) sin importar ProductosModule
  // completo, para no crear un ciclo entre modulos.
  imports: [TypeOrmModule.forFeature([Proveedor, Producto])],
  controllers: [ProveedoresController],
  providers: [ProveedoresService],
  exports: [ProveedoresService],
})
export class ProveedoresModule {}
