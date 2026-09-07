import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Categoria } from './entities/categoria.entity.js';
import { Producto } from '../productos/entities/producto.entity.js';
import { CategoriasService } from './categorias.service.js';
import { CategoriasController } from './categorias.controller.js';

@Module({
  // Se registra tambien el repositorio de Producto (solo para el chequeo
  // de "tiene productos asociados" al borrar) sin importar ProductosModule
  // completo, para no crear un ciclo entre modulos.
  imports: [TypeOrmModule.forFeature([Categoria, Producto])],
  controllers: [CategoriasController],
  providers: [CategoriasService],
  exports: [CategoriasService],
})
export class CategoriasModule {}
