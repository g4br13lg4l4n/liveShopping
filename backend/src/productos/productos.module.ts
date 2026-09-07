import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Producto } from './entities/producto.entity.js';
import { ProductosService } from './productos.service.js';
import { ProductosController } from './productos.controller.js';
import { CategoriasModule } from '../categorias/categorias.module.js';
import { EstadosProductoModule } from '../estados-producto/estados-producto.module.js';

@Module({
  imports: [TypeOrmModule.forFeature([Producto]), CategoriasModule, EstadosProductoModule],
  controllers: [ProductosController],
  providers: [ProductosService],
  exports: [ProductosService],
})
export class ProductosModule {}
