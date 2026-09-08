import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Convierte `productos.proveedor` (texto libre) en un catalogo editable
 * (`proveedores`), igual que se hizo antes con categorias y estados de
 * producto. Escribir el proveedor a mano en cada producto invitaba a
 * tener "Amazon", "amazon" y "AMZN" como si fueran cosas distintas.
 *
 * Siembra los tres de arranque (Temu, Amazon, Mercado Libre), da de alta
 * como catalogo cualquier proveedor que ya estuviera escrito a mano en un
 * producto, enlaza los productos existentes y elimina la columna vieja.
 *
 * proveedor_id es opcional y con ON DELETE SET NULL: un producto puede no
 * tener proveedor, y borrar un proveedor no debe borrar productos (el
 * servicio ademas bloquea el borrado si tiene productos asociados).
 */
export class ProveedoresCatalogo1788836320648 implements MigrationInterface {
  name = 'ProveedoresCatalogo1788836320648';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "proveedores" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "nombre" varchar(120) NOT NULL,
        "notas" text,
        "activo" boolean NOT NULL DEFAULT true,
        "creado_en" timestamptz NOT NULL DEFAULT now(),
        "actualizado_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_proveedores" PRIMARY KEY ("id")
      )
    `);

    // Unicidad insensible a mayusculas: "Amazon" y "amazon" son el mismo.
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_proveedores_nombre" ON "proveedores" (lower("nombre"))`,
    );

    await queryRunner.query(
      `INSERT INTO "proveedores" ("nombre") VALUES ('Temu'), ('Amazon'), ('Mercado Libre')`,
    );

    await queryRunner.query(`ALTER TABLE "productos" ADD COLUMN "proveedor_id" uuid`);

    // Proveedores que ya venian escritos a mano y no coinciden con los
    // sembrados arriba: se dan de alta en el catalogo. DISTINCT ON sobre
    // lower() evita que dos variantes de mayusculas del mismo nombre
    // choquen contra el indice unico.
    await queryRunner.query(`
      INSERT INTO "proveedores" ("nombre")
      SELECT DISTINCT ON (lower(btrim(p."proveedor"))) btrim(p."proveedor")
      FROM "productos" p
      WHERE p."proveedor" IS NOT NULL
        AND btrim(p."proveedor") <> ''
        AND NOT EXISTS (
          SELECT 1 FROM "proveedores" pr WHERE lower(pr."nombre") = lower(btrim(p."proveedor"))
        )
      ORDER BY lower(btrim(p."proveedor"))
    `);

    await queryRunner.query(`
      UPDATE "productos" p
      SET "proveedor_id" = pr."id"
      FROM "proveedores" pr
      WHERE p."proveedor" IS NOT NULL
        AND lower(btrim(p."proveedor")) = lower(pr."nombre")
    `);

    await queryRunner.query(
      `ALTER TABLE "productos" ADD CONSTRAINT "FK_productos_proveedor" FOREIGN KEY ("proveedor_id") REFERENCES "proveedores"("id") ON DELETE SET NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_productos_proveedor_id" ON "productos" ("proveedor_id")`,
    );

    await queryRunner.query(`ALTER TABLE "productos" DROP COLUMN "proveedor"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "productos" ADD COLUMN "proveedor" varchar(120)`);
    await queryRunner.query(`
      UPDATE "productos" p
      SET "proveedor" = pr."nombre"
      FROM "proveedores" pr
      WHERE p."proveedor_id" = pr."id"
    `);

    await queryRunner.query(`DROP INDEX "IDX_productos_proveedor_id"`);
    await queryRunner.query(`ALTER TABLE "productos" DROP CONSTRAINT "FK_productos_proveedor"`);
    await queryRunner.query(`ALTER TABLE "productos" DROP COLUMN "proveedor_id"`);
    await queryRunner.query(`DROP TABLE "proveedores"`);
  }
}
