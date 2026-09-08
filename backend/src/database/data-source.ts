import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { config } from 'dotenv';

import { Usuario } from '../usuarios/entities/usuario.entity.js';
import { Producto } from '../productos/entities/producto.entity.js';
import { Categoria } from '../categorias/entities/categoria.entity.js';
import { EstadoProducto } from '../estados-producto/entities/estado-producto.entity.js';
import { Cliente } from '../clientes/entities/cliente.entity.js';
import { Direccion } from '../direcciones/entities/direccion.entity.js';
import { Pedido } from '../pedidos/entities/pedido.entity.js';
import { PedidoItem } from '../pedidos/entities/pedido-item.entity.js';
import { Pago } from '../pagos/entities/pago.entity.js';
import { Live } from '../lives/entities/live.entity.js';
import { Proveedor } from '../proveedores/entities/proveedor.entity.js';
import { Prospecto } from '../prospectos/entities/prospecto.entity.js';

config();

/**
 * DataSource standalone usada por el CLI de TypeORM (generar/correr
 * migraciones) fuera del ciclo de vida de Nest. La app en runtime usa su
 * propia instancia creada por TypeOrmModule (ver app.module.ts), con las
 * mismas opciones leidas via ConfigService; se mantienen separadas porque
 * el CLI no tiene el contenedor de dependencias de Nest disponible.
 */
// Un unico export: el CLI de TypeORM (`loadDataSource`) escanea el modulo
// compilado buscando instancias de DataSource y falla si encuentra mas de
// una — aunque sean la misma instancia bajo `default` y un nombre propio.
export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT ?? '5432', 10),
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  entities: [Usuario, Producto, Categoria, EstadoProducto, Proveedor, Prospecto, Cliente, Direccion, Pedido, PedidoItem, Pago, Live],
  migrations: ['dist/database/migrations/*.js'],
  synchronize: false,
  logging: process.env.NODE_ENV === 'development',
});
