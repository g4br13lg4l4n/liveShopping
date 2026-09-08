import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { APP_GUARD, APP_FILTER } from '@nestjs/core';

import configuration from './config/configuration.js';
import { validationSchema } from './config/validation.schema.js';

import { Usuario } from './usuarios/entities/usuario.entity.js';
import { Producto } from './productos/entities/producto.entity.js';
import { Cliente } from './clientes/entities/cliente.entity.js';
import { Pedido } from './pedidos/entities/pedido.entity.js';
import { PedidoItem } from './pedidos/entities/pedido-item.entity.js';
import { Pago } from './pagos/entities/pago.entity.js';
import { Live } from './lives/entities/live.entity.js';
import { Proveedor } from './proveedores/entities/proveedor.entity.js';
import { Prospecto } from './prospectos/entities/prospecto.entity.js';
import { Categoria } from './categorias/entities/categoria.entity.js';
import { EstadoProducto } from './estados-producto/entities/estado-producto.entity.js';
import { Direccion } from './direcciones/entities/direccion.entity.js';

import { JwtAuthGuard } from './common/guards/jwt-auth.guard.js';
import { RolesGuard } from './common/guards/roles.guard.js';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter.js';
import { HealthController } from './common/health.controller.js';

import { UsuariosModule } from './usuarios/usuarios.module.js';
import { AuthModule } from './auth/auth.module.js';
import { ProductosModule } from './productos/productos.module.js';
import { CategoriasModule } from './categorias/categorias.module.js';
import { EstadosProductoModule } from './estados-producto/estados-producto.module.js';
import { ClientesModule } from './clientes/clientes.module.js';
import { PedidosModule } from './pedidos/pedidos.module.js';
import { DireccionesModule } from './direcciones/direcciones.module.js';
import { PagosModule } from './pagos/pagos.module.js';
import { ProveedoresModule } from './proveedores/proveedores.module.js';
import { ProspectosModule } from './prospectos/prospectos.module.js';
import { LivesModule } from './lives/lives.module.js';
import { ReportesModule } from './reportes/reportes.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      // @nestjs/config >=11 tipa `validationSchema` contra el spec Standard
      // Schema (Zod, Arktype, etc.), no contra Joi. Para seguir usando Joi
      // (que sigue siendo la libreria mas madura para esto) se valida a
      // mano con la funcion `validate`, que Nest soporta para cualquier
      // libreria de validacion.
      validate: (config: Record<string, unknown>) => {
        const { error, value } = validationSchema.validate(config, {
          abortEarly: false,
          allowUnknown: true,
        });
        if (error) {
          throw new Error(`Configuracion invalida: ${error.message}`);
        }
        return value;
      },
    }),

    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        // Generico explicito: sin el, TS infiere el tipo de retorno contra
        // TODO el union de DataSourceOptions (postgres/sqlite/mongo/...) y
        // termina aceptando tipos de otros drivers (ej. Buffer para sqlite).
        host: config.getOrThrow<string>('database.host'),
        port: config.getOrThrow<number>('database.port'),
        username: config.getOrThrow<string>('database.user'),
        password: config.getOrThrow<string>('database.password'),
        database: config.getOrThrow<string>('database.name'),
        entities: [Usuario, Producto, Categoria, EstadoProducto, Proveedor, Prospecto, Cliente, Direccion, Pedido, PedidoItem, Pago, Live],
        // NUNCA true: el esquema solo cambia mediante migraciones versionadas.
        synchronize: false,
        migrationsRun: false,
        logging: config.get<string>('nodeEnv') === 'development',
      }),
    }),

    UsuariosModule,
    AuthModule,
    CategoriasModule,
    EstadosProductoModule,
    ProductosModule,
    ClientesModule,
    DireccionesModule,
    PedidosModule,
    PagosModule,
    ProveedoresModule,
    LivesModule,
    ProspectosModule,
    ReportesModule,
  ],
  controllers: [HealthController],
  providers: [
    // Orden: primero autentica (JWT), luego autoriza (roles). Protege
    // TODA la API por defecto; un endpoint se abre solo con @Public().
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
