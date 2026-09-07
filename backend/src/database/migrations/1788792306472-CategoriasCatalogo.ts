import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Convierte `productos.categoria` (texto libre) en un catalogo relacional
 * de categorias/subcategorias (tabla `categorias`, un solo nivel de
 * anidamiento via `categoria_padre_id`). Evita categorias duplicadas
 * (indices unicos case-insensitive, con ambito por categoria padre) y
 * habilita filtrar productos por categoria de forma confiable.
 *
 * Migra los valores existentes de `productos.categoria` a categorias raiz
 * (uno por cada valor distinto no vacio) antes de eliminar la columna.
 */
export class CategoriasCatalogo1788792306472 implements MigrationInterface {
  name = 'CategoriasCatalogo1788792306472';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "categorias" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "nombre" varchar(80) NOT NULL,
        "categoria_padre_id" uuid,
        "activa" boolean NOT NULL DEFAULT true,
        "creado_en" timestamptz NOT NULL DEFAULT now(),
        "actualizado_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_categorias" PRIMARY KEY ("id"),
        CONSTRAINT "FK_categorias_categoria_padre" FOREIGN KEY ("categoria_padre_id") REFERENCES "categorias"("id") ON DELETE RESTRICT
      )
    `);

    // Indices unicos case-insensitive, con ambito por categoria padre: un
    // indice normal no alcanza porque en Postgres NULL <> NULL, asi que dos
    // categorias raiz con el mismo nombre no chocarian con un unico simple.
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_categorias_nombre_raiz" ON "categorias" (lower("nombre")) WHERE "categoria_padre_id" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_categorias_nombre_padre" ON "categorias" (lower("nombre"), "categoria_padre_id") WHERE "categoria_padre_id" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_categorias_categoria_padre_id" ON "categorias" ("categoria_padre_id")`,
    );

    // --- Migracion de datos: un valor distinto de productos.categoria -> una categoria raiz ---
    await queryRunner.query(`
      INSERT INTO "categorias" ("nombre")
      SELECT DISTINCT trim(p."categoria")
      FROM "productos" p
      WHERE p."categoria" IS NOT NULL AND trim(p."categoria") <> ''
    `);

    await queryRunner.query(`ALTER TABLE "productos" ADD COLUMN "categoria_id" uuid`);

    await queryRunner.query(`
      UPDATE "productos" p
      SET "categoria_id" = c."id"
      FROM "categorias" c
      WHERE p."categoria" IS NOT NULL
        AND trim(p."categoria") <> ''
        AND c."categoria_padre_id" IS NULL
        AND lower(c."nombre") = lower(trim(p."categoria"))
    `);

    await queryRunner.query(
      `ALTER TABLE "productos" ADD CONSTRAINT "FK_productos_categoria" FOREIGN KEY ("categoria_id") REFERENCES "categorias"("id") ON DELETE RESTRICT`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_productos_categoria_id" ON "productos" ("categoria_id")`);

    await queryRunner.query(`ALTER TABLE "productos" DROP COLUMN "categoria"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "productos" ADD COLUMN "categoria" varchar(80)`);
    await queryRunner.query(`
      UPDATE "productos" p
      SET "categoria" = c."nombre"
      FROM "categorias" c
      WHERE p."categoria_id" = c."id"
    `);

    await queryRunner.query(`ALTER TABLE "productos" DROP COLUMN "categoria_id"`);
    await queryRunner.query(`DROP TABLE "categorias"`);
  }
}
