import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Pedido } from './entities/pedido.entity.js';
import { PedidoItem } from './entities/pedido-item.entity.js';
import { Producto } from '../productos/entities/producto.entity.js';
import { Cliente } from '../clientes/entities/cliente.entity.js';
// Repositorio de Live inyectado directamente (no LivesModule completo):
// LivesModule ya importa PedidosModule para usar PedidosService en sus
// KPIs, asi que importarlo de vuelta aqui crearia un ciclo entre modulos.
import { Live } from '../lives/entities/live.entity.js';
import { PedidosService } from './pedidos.service.js';
import { PedidosController } from './pedidos.controller.js';
import { ClientesModule } from '../clientes/clientes.module.js';
import { EstadosProductoModule } from '../estados-producto/estados-producto.module.js';
import { DireccionesModule } from '../direcciones/direcciones.module.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Pedido, PedidoItem, Producto, Cliente, Live]),
    ClientesModule,
    EstadosProductoModule,
    DireccionesModule,
  ],
  controllers: [PedidosController],
  providers: [PedidosService],
  exports: [PedidosService],
})
export class PedidosModule {}
