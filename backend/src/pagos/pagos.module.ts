import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Pago } from './entities/pago.entity.js';
import { Pedido } from '../pedidos/entities/pedido.entity.js';
import { PagosService } from './pagos.service.js';
import { PagosController } from './pagos.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([Pago, Pedido])],
  controllers: [PagosController],
  providers: [PagosService],
  exports: [PagosService],
})
export class PagosModule {}
