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
// PagosModule no depende de PedidosModule (inyecta el repositorio de
// Pedido directamente, ver pagos.module.ts), asi que importarlo aqui no
// crea un ciclo: se usa para validar que un pedido este realmente
// cubierto antes de dejarlo pasar a "pagado" a mano.
import { PagosModule } from '../pagos/pagos.module.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Pedido, PedidoItem, Producto, Cliente, Live]),
    ClientesModule,
    EstadosProductoModule,
    DireccionesModule,
    PagosModule,
  ],
  controllers: [PedidosController],
  providers: [PedidosService],
  exports: [PedidosService],
})
export class PedidosModule {}
