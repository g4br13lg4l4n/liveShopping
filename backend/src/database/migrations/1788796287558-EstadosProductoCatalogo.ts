import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Convierte `productos.estado` (enum fijo: prueba/activo/agotado/
 * descartado) en un catalogo editable (tabla `estados_producto`), igual
 * que se hizo con las categorias. La logica de negocio que antes
 * dependia de comparar contra esos 4 valores fijos ahora se apoya en
 * banderas del catalogo:
 *  - disponible_para_venta (antes: estado = 'activo')
 *  - bloquea_venta (antes: estado = 'descartado')
 *  - es_estado_agotado (antes: se asignaba 'agotado' a mano al llegar a
 *    stock 0)
 *  - predeterminado (antes: 'prueba' al crear un producto sin estado)
 *
 * Siembra los 4 estados existentes con las banderas equivalentes a su
 * comportamiento actual, migra `productos.estado` -> `estado_id` y
 * elimina la columna y el tipo enum viejos.
 */
export class EstadosProductoCatalogo1788796287558 implements MigrationInterface {
  name = 'EstadosProductoCatalogo1788796287558';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "estados_producto" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "nombre" varchar(60) NOT NULL,
        "color" varchar(10) NOT NULL DEFAULT 'muted',
        "disponible_para_venta" boolean NOT NULL DEFAULT false,
        "bloquea_venta" boolean NOT NULL DEFAULT false,
        "es_estado_agotado" boolean NOT NULL DEFAULT false,
        "predeterminado" boolean NOT NULL DEFAULT false,
        "activo" boolean NOT NULL DEFAULT true,
        "creado_en" timestamptz NOT NULL DEFAULT now(),
        "actualizado_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_estados_producto" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_estados_producto_nombre" ON "estados_producto" (lower("nombre"))`,
    );
    // "Una sola a la vez": un indice unico parcial sobre un booleano hace
    // que, entre las filas donde es true, solo pueda haber una (todas
    // comparten el mismo valor true, y el indice exige unicidad).
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_estados_producto_predeterminado" ON "estados_producto" ("predeterminado") WHERE "predeterminado" = true`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_estados_producto_agotado" ON "estados_producto" ("es_estado_agotado") WHERE "es_estado_agotado" = true`,
    );

    // --- Siembra: los 4 estados existentes, con banderas equivalentes a su comportamiento actual ---
    await queryRunner.query(`
      INSERT INTO "estados_producto"
        ("nombre", "color", "disponible_para_venta", "bloquea_venta", "es_estado_agotado", "predeterminado")
      VALUES
        ('Prueba', 'muted', false, false, false, true),
        ('Activo', 'good', true, false, false, false),
        ('Agotado', 'bad', false, false, true, false),
        ('Descartado', 'muted', false, true, false, false)
    `);

    // --- Migracion de datos: productos.estado (enum) -> productos.estado_id (FK) ---
    await queryRunner.query(`ALTER TABLE "productos" ADD COLUMN "estado_id" uuid`);
    await queryRunner.query(`
      UPDATE "productos" p
      SET "estado_id" = e."id"
      FROM "estados_producto" e
      WHERE lower(e."nombre") = p."estado"::text
    `);
    // Todo producto existente tenia un valor del enum (nunca era NULL), y
    // los 4 valores posibles quedaron sembrados arriba, asi que a esta
    // altura ningun producto deberia quedar sin estado_id.
    await queryRunner.query(`ALTER TABLE "productos" ALTER COLUMN "estado_id" SET NOT NULL`);

    await queryRunner.query(
      `ALTER TABLE "productos" ADD CONSTRAINT "FK_productos_estado" FOREIGN KEY ("estado_id") REFERENCES "estados_producto"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_productos_estado_id" ON "productos" ("estado_id")`);

    await queryRunner.query(`ALTER TABLE "productos" DROP COLUMN "estado"`);
    await queryRunner.query(`DROP TYPE "productos_estado_enum"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "productos_estado_enum" AS ENUM ('prueba', 'activo', 'agotado', 'descartado')`,
    );
    await queryRunner.query(
      `ALTER TABLE "productos" ADD COLUMN "estado" "productos_estado_enum" NOT NULL DEFAULT 'prueba'`,
    );
    await queryRunner.query(`
      UPDATE "productos" p
      SET "estado" = lower(e."nombre")::"productos_estado_enum"
      FROM "estados_producto" e
      WHERE p."estado_id" = e."id"
        AND lower(e."nombre") IN ('prueba', 'activo', 'agotado', 'descartado')
    `);

    await queryRunner.query(`ALTER TABLE "productos" DROP COLUMN "estado_id"`);
    await queryRunner.query(`DROP TABLE "estados_producto"`);
  }
}
