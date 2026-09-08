import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Ciclo de vida del live (planeado -> en_vivo -> finalizado), antes solo
 * existia el booleano suelto `activo` (sin usar en ningun flujo real).
 *
 * `iniciado_en`/`finalizado_en` quedan como registro de cuando paso cada
 * transicion (util a futuro para reportes de duracion). El indice unico
 * parcial garantiza que nunca haya mas de un live "en_vivo" a la vez: es
 * la fuente de verdad que usa PedidosService para asignar automaticamente
 * el live activo a cada pedido nuevo mientras se este transmitiendo.
 *
 * Backfill: lives cuya fecha ya paso quedan como "finalizado" (no tiene
 * sentido dejarlos en "planeado" para siempre); los futuros quedan en
 * "planeado", que ya es el default de la columna.
 */
export class EstadoLive1788829170213 implements MigrationInterface {
  name = 'EstadoLive1788829170213';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TYPE "lives_estado_enum" AS ENUM ('planeado', 'en_vivo', 'finalizado')`);
    await queryRunner.query(
      `ALTER TABLE "lives" ADD COLUMN "estado" "lives_estado_enum" NOT NULL DEFAULT 'planeado'`,
    );
    await queryRunner.query(`ALTER TABLE "lives" ADD COLUMN "iniciado_en" timestamptz`);
    await queryRunner.query(`ALTER TABLE "lives" ADD COLUMN "finalizado_en" timestamptz`);

    await queryRunner.query(`UPDATE "lives" SET "estado" = 'finalizado' WHERE "fecha" < now()`);

    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_lives_en_vivo_unico" ON "lives" ((true)) WHERE "estado" = 'en_vivo'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_lives_en_vivo_unico"`);
    await queryRunner.query(`ALTER TABLE "lives" DROP COLUMN "finalizado_en"`);
    await queryRunner.query(`ALTER TABLE "lives" DROP COLUMN "iniciado_en"`);
    await queryRunner.query(`ALTER TABLE "lives" DROP COLUMN "estado"`);
    await queryRunner.query(`DROP TYPE "lives_estado_enum"`);
  }
}
