import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Prospecto } from './entities/prospecto.entity.js';
import { ProspectosService } from './prospectos.service.js';
import { ProspectosController } from './prospectos.controller.js';
import { ProductosModule } from '../productos/productos.module.js';

@Module({
  // ProductosModule no depende de Prospectos, asi que importarlo aqui no
  // crea un ciclo: se usa para dar de alta el producto al comprar.
  imports: [TypeOrmModule.forFeature([Prospecto]), ProductosModule],
  controllers: [ProspectosController],
  providers: [ProspectosService],
  exports: [ProspectosService],
})
export class ProspectosModule {}
