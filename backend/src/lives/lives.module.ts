import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Live } from './entities/live.entity.js';
import { Producto } from '../productos/entities/producto.entity.js';
import { LivesService } from './lives.service.js';
import { LivesController } from './lives.controller.js';
import { PedidosModule } from '../pedidos/pedidos.module.js';

@Module({
  imports: [TypeOrmModule.forFeature([Live, Producto]), PedidosModule],
  controllers: [LivesController],
  providers: [LivesService],
  exports: [LivesService],
})
export class LivesModule {}
