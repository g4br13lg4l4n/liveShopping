import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Historial de direcciones por cliente (antes: 3 columnas sueltas en
 * `clientes` — direccion/zona/referencias_entrega, una sola direccion
 * posible por cliente, sin coordenadas).
 *
 * Crea `direcciones` (varias por cliente, una "predeterminada",
 * lat/lng opcionales para el mapa), migra los datos existentes de
 * `clientes` a una primera fila por cliente, y elimina esas 3 columnas.
 *
 * En `pedidos` agrega `direccion_id` (a que direccion del historial se
 * entrega) + `lat_entrega`/`lng_entrega` (snapshot de coordenadas al
 * momento del pedido, igual que `direccion_entrega`/`zona_entrega` ya
 * eran snapshots de texto). `direccion_id` es opcional y con
 * ON DELETE SET NULL: si se borra la direccion despues, el pedido
 * conserva su snapshot de texto/coordenadas intacto.
 */
export class DireccionesCatalogo1788813404774 implements MigrationInterface {
  name = 'DireccionesCatalogo1788813404774';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "direcciones" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "cliente_id" uuid NOT NULL,
        "etiqueta" varchar(60) NOT NULL DEFAULT 'Principal',
        "direccion" varchar(255) NOT NULL,
        "zona" varchar(100),
        "referencias_entrega" text,
        "lat" numeric(10,7),
        "lng" numeric(10,7),
        "predeterminada" boolean NOT NULL DEFAULT false,
        "activa" boolean NOT NULL DEFAULT true,
        "creado_en" timestamptz NOT NULL DEFAULT now(),
        "actualizado_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_direcciones" PRIMARY KEY ("id"),
        CONSTRAINT "FK_direcciones_cliente" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`CREATE INDEX "IDX_direcciones_cliente_id" ON "direcciones" ("cliente_id")`);
    // "Una sola a la vez" por cliente: unicidad parcial sobre (cliente_id)
    // entre las filas donde predeterminada = true.
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_direcciones_predeterminada" ON "direcciones" ("cliente_id") WHERE "predeterminada" = true`,
    );

    // --- Migracion de datos: clientes.direccion/zona/referencias_entrega -> primera fila en direcciones ---
    await queryRunner.query(`
      INSERT INTO "direcciones" ("cliente_id", "etiqueta", "direccion", "zona", "referencias_entrega", "predeterminada")
      SELECT "id", 'Principal', "direccion", "zona", "referencias_entrega", true
      FROM "clientes"
      WHERE "direccion" IS NOT NULL AND btrim("direccion") <> ''
    `);

    await queryRunner.query(`ALTER TABLE "clientes" DROP COLUMN "direccion"`);
    await queryRunner.query(`ALTER TABLE "clientes" DROP COLUMN "zona"`);
    await queryRunner.query(`ALTER TABLE "clientes" DROP COLUMN "referencias_entrega"`);

    // --- pedidos: direccion elegida del historial + snapshot de coordenadas ---
    await queryRunner.query(`ALTER TABLE "pedidos" ADD COLUMN "direccion_id" uuid`);
    await queryRunner.query(`ALTER TABLE "pedidos" ADD COLUMN "lat_entrega" numeric(10,7)`);
    await queryRunner.query(`ALTER TABLE "pedidos" ADD COLUMN "lng_entrega" numeric(10,7)`);

    // Backfill best-effort: si el texto de direccion_entrega/zona_entrega
    // del pedido coincide con la direccion recien creada de ese mismo
    // cliente, enlazamos el pedido a esa fila (no es exacto en todos los
    // casos, pero cubre el caso comun de pedidos anteriores al catalogo).
    await queryRunner.query(`
      UPDATE "pedidos" p
      SET "direccion_id" = d."id"
      FROM "direcciones" d
      WHERE p."cliente_id" = d."cliente_id"
        AND p."direccion_entrega" IS NOT NULL
        AND btrim(p."direccion_entrega") = btrim(d."direccion")
    `);

    await queryRunner.query(
      `ALTER TABLE "pedidos" ADD CONSTRAINT "FK_pedidos_direccion" FOREIGN KEY ("direccion_id") REFERENCES "direcciones"("id") ON DELETE SET NULL`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_pedidos_direccion_id" ON "pedidos" ("direccion_id")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "pedidos" DROP CONSTRAINT "FK_pedidos_direccion"`);
    await queryRunner.query(`ALTER TABLE "pedidos" DROP COLUMN "direccion_id"`);
    await queryRunner.query(`ALTER TABLE "pedidos" DROP COLUMN "lat_entrega"`);
    await queryRunner.query(`ALTER TABLE "pedidos" DROP COLUMN "lng_entrega"`);

    await queryRunner.query(`ALTER TABLE "clientes" ADD COLUMN "direccion" varchar(255)`);
    await queryRunner.query(`ALTER TABLE "clientes" ADD COLUMN "zona" varchar(100)`);
    await queryRunner.query(`ALTER TABLE "clientes" ADD COLUMN "referencias_entrega" text`);

    await queryRunner.query(`
      UPDATE "clientes" c
      SET "direccion" = d."direccion", "zona" = d."zona", "referencias_entrega" = d."referencias_entrega"
      FROM "direcciones" d
      WHERE d."cliente_id" = c."id" AND d."predeterminada" = true
    `);

    await queryRunner.query(`DROP TABLE "direcciones"`);
  }
}
