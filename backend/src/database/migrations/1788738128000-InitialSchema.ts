import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Esquema inicial completo, escrito a mano con SQL explicito (no generado
 * por `migration:generate`) para tener control total sobre tipos, enums,
 * llaves foraneas e indices desde el primer commit versionado del
 * esquema. A partir de aqui, todo cambio de esquema se hace con una
 * migracion nueva; `synchronize` permanece siempre en `false`.
 */
export class InitialSchema1788738128000 implements MigrationInterface {
  name = 'InitialSchema1788738128000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // --- Tipos ENUM ---
    await queryRunner.query(`CREATE TYPE "usuarios_rol_enum" AS ENUM ('admin', 'operador')`);
    await queryRunner.query(
      `CREATE TYPE "productos_estado_enum" AS ENUM ('prueba', 'activo', 'agotado', 'descartado')`,
    );
    await queryRunner.query(
      `CREATE TYPE "lives_plataforma_enum" AS ENUM ('tiktok', 'facebook', 'instagram', 'otro')`,
    );
    await queryRunner.query(
      `CREATE TYPE "pedidos_canal_enum" AS ENUM ('live_tiktok', 'facebook', 'instagram', 'whatsapp', 'otro')`,
    );
    await queryRunner.query(
      `CREATE TYPE "pedidos_estado_enum" AS ENUM ('apartado', 'confirmado', 'pagado', 'empacado', 'enviado', 'entregado', 'cancelado')`,
    );
    await queryRunner.query(
      `CREATE TYPE "pedidos_tipo_entrega_enum" AS ENUM ('entrega_local', 'paqueteria', 'recoleccion')`,
    );
    await queryRunner.query(
      `CREATE TYPE "pedidos_estado_entrega_enum" AS ENUM ('por_preparar', 'en_ruta', 'entregado', 'problema')`,
    );
    await queryRunner.query(
      `CREATE TYPE "pagos_metodo_enum" AS ENUM ('efectivo', 'transferencia', 'tarjeta', 'link_pago')`,
    );

    // --- usuarios ---
    await queryRunner.query(`
      CREATE TABLE "usuarios" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "nombre" varchar(120) NOT NULL,
        "email" varchar(180) NOT NULL,
        "password_hash" varchar(255) NOT NULL,
        "rol" "usuarios_rol_enum" NOT NULL DEFAULT 'operador',
        "activo" boolean NOT NULL DEFAULT true,
        "refresh_token_hash" varchar(255),
        "creado_en" timestamptz NOT NULL DEFAULT now(),
        "actualizado_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_usuarios" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_usuarios_email" ON "usuarios" ("email")`);

    // --- productos ---
    await queryRunner.query(`
      CREATE TABLE "productos" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "sku" varchar(40) NOT NULL,
        "nombre" varchar(150) NOT NULL,
        "categoria" varchar(80),
        "temporada" varchar(80),
        "costo_unitario" numeric(12,2) NOT NULL,
        "empaque" numeric(12,2) NOT NULL DEFAULT 0,
        "envio" numeric(12,2) NOT NULL DEFAULT 0,
        "comision_pct" numeric(5,4) NOT NULL DEFAULT 0,
        "descuento_esperado_pct" numeric(5,4) NOT NULL DEFAULT 0,
        "merma_pct" numeric(5,4) NOT NULL DEFAULT 0,
        "margen_objetivo_pct" numeric(5,4) NOT NULL DEFAULT 0.5,
        "precio_sugerido" numeric(12,2),
        "stock_disponible" integer NOT NULL DEFAULT 0,
        "proveedor" varchar(120),
        "foto_url" varchar(500),
        "estado" "productos_estado_enum" NOT NULL DEFAULT 'prueba',
        "creado_en" timestamptz NOT NULL DEFAULT now(),
        "actualizado_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_productos" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_productos_sku" ON "productos" ("sku")`);

    // --- clientes ---
    await queryRunner.query(`
      CREATE TABLE "clientes" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "nombre" varchar(150) NOT NULL,
        "telefono" varchar(30),
        "zona" varchar(100),
        "direccion" varchar(255),
        "referencias_entrega" text,
        "notas" text,
        "creado_en" timestamptz NOT NULL DEFAULT now(),
        "actualizado_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_clientes" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_clientes_telefono" ON "clientes" ("telefono")`);
    await queryRunner.query(`CREATE INDEX "IDX_clientes_nombre" ON "clientes" ("nombre")`);

    // --- lives ---
    await queryRunner.query(`
      CREATE TABLE "lives" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "fecha" timestamptz NOT NULL,
        "plataforma" "lives_plataforma_enum" NOT NULL,
        "comentarios" text,
        "activo" boolean NOT NULL DEFAULT true,
        "creado_en" timestamptz NOT NULL DEFAULT now(),
        "actualizado_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_lives" PRIMARY KEY ("id")
      )
    `);

    // --- pedidos (con numero de folio via secuencia) ---
    await queryRunner.query(`CREATE SEQUENCE "pedidos_numero_seq"`);
    await queryRunner.query(`
      CREATE TABLE "pedidos" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "numero" integer NOT NULL DEFAULT nextval('pedidos_numero_seq'),
        "cliente_id" uuid NOT NULL,
        "live_id" uuid,
        "canal" "pedidos_canal_enum" NOT NULL DEFAULT 'otro',
        "descuento" numeric(12,2) NOT NULL DEFAULT 0,
        "estado" "pedidos_estado_enum" NOT NULL DEFAULT 'apartado',
        "problema" boolean NOT NULL DEFAULT false,
        "problema_detalle" text,
        "tipo_entrega" "pedidos_tipo_entrega_enum",
        "direccion_entrega" varchar(255),
        "zona_entrega" varchar(100),
        "costo_envio" numeric(12,2) NOT NULL DEFAULT 0,
        "responsable_entrega" varchar(120),
        "fecha_programada" date,
        "estado_entrega" "pedidos_estado_entrega_enum" NOT NULL DEFAULT 'por_preparar',
        "notas" text,
        "creado_en" timestamptz NOT NULL DEFAULT now(),
        "actualizado_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_pedidos" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_pedidos_numero" UNIQUE ("numero"),
        CONSTRAINT "FK_pedidos_cliente" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_pedidos_live" FOREIGN KEY ("live_id") REFERENCES "lives"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(`ALTER SEQUENCE "pedidos_numero_seq" OWNED BY "pedidos"."numero"`);
    await queryRunner.query(`CREATE INDEX "IDX_pedidos_cliente" ON "pedidos" ("cliente_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_pedidos_live" ON "pedidos" ("live_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_pedidos_estado" ON "pedidos" ("estado")`);

    // --- pedido_items ---
    await queryRunner.query(`
      CREATE TABLE "pedido_items" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "pedido_id" uuid NOT NULL,
        "producto_id" uuid NOT NULL,
        "cantidad" integer NOT NULL,
        "precio_unitario_vendido" numeric(12,2) NOT NULL,
        "costo_unitario_snapshot" numeric(12,2) NOT NULL,
        "empaque_snapshot" numeric(12,2) NOT NULL DEFAULT 0,
        "envio_snapshot" numeric(12,2) NOT NULL DEFAULT 0,
        "comision_pct_snapshot" numeric(5,4) NOT NULL DEFAULT 0,
        "merma_pct_snapshot" numeric(5,4) NOT NULL DEFAULT 0,
        "creado_en" timestamptz NOT NULL DEFAULT now(),
        "actualizado_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_pedido_items" PRIMARY KEY ("id"),
        CONSTRAINT "FK_pedido_items_pedido" FOREIGN KEY ("pedido_id") REFERENCES "pedidos"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_pedido_items_producto" FOREIGN KEY ("producto_id") REFERENCES "productos"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_pedido_items_pedido" ON "pedido_items" ("pedido_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_pedido_items_producto" ON "pedido_items" ("producto_id")`);

    // --- pagos ---
    await queryRunner.query(`
      CREATE TABLE "pagos" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "pedido_id" uuid NOT NULL,
        "metodo" "pagos_metodo_enum" NOT NULL,
        "monto" numeric(12,2) NOT NULL,
        "evidencia_url" varchar(500),
        "fecha_limite" date,
        "reembolsado" boolean NOT NULL DEFAULT false,
        "notas" text,
        "creado_en" timestamptz NOT NULL DEFAULT now(),
        "actualizado_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_pagos" PRIMARY KEY ("id"),
        CONSTRAINT "FK_pagos_pedido" FOREIGN KEY ("pedido_id") REFERENCES "pedidos"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_pagos_pedido" ON "pagos" ("pedido_id")`);

    // --- live_productos_mostrados (M:N) ---
    await queryRunner.query(`
      CREATE TABLE "live_productos_mostrados" (
        "live_id" uuid NOT NULL,
        "producto_id" uuid NOT NULL,
        CONSTRAINT "PK_live_productos_mostrados" PRIMARY KEY ("live_id", "producto_id"),
        CONSTRAINT "FK_lpm_live" FOREIGN KEY ("live_id") REFERENCES "lives"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_lpm_producto" FOREIGN KEY ("producto_id") REFERENCES "productos"("id") ON DELETE CASCADE
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "live_productos_mostrados"`);
    await queryRunner.query(`DROP TABLE "pagos"`);
    await queryRunner.query(`DROP TABLE "pedido_items"`);
    await queryRunner.query(`DROP TABLE "pedidos"`);
    await queryRunner.query(`DROP SEQUENCE IF EXISTS "pedidos_numero_seq"`);
    await queryRunner.query(`DROP TABLE "lives"`);
    await queryRunner.query(`DROP TABLE "clientes"`);
    await queryRunner.query(`DROP TABLE "productos"`);
    await queryRunner.query(`DROP TABLE "usuarios"`);

    await queryRunner.query(`DROP TYPE "pagos_metodo_enum"`);
    await queryRunner.query(`DROP TYPE "pedidos_estado_entrega_enum"`);
    await queryRunner.query(`DROP TYPE "pedidos_tipo_entrega_enum"`);
    await queryRunner.query(`DROP TYPE "pedidos_estado_enum"`);
    await queryRunner.query(`DROP TYPE "pedidos_canal_enum"`);
    await queryRunner.query(`DROP TYPE "lives_plataforma_enum"`);
    await queryRunner.query(`DROP TYPE "productos_estado_enum"`);
    await queryRunner.query(`DROP TYPE "usuarios_rol_enum"`);
  }
}
