import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Catalogo de productos PROSPECTO: candidatos a comprar, con la señal de
 * demanda que los hizo candidatos y la evaluacion financiera contra el
 * precio real de mercado.
 *
 * Es la etapa que faltaba antes de `productos`: hoy la decision de que
 * comprar se toma fuera del sistema y no queda registro, asi que no hay
 * forma de saber despues si las señales externas (Merchant Center,
 * Mercado Libre, TikTok) realmente predicen lo que se vende en los lives.
 *
 * `ranking_anterior` guarda la posicion de la importacion pasada para
 * poder calcular `cambio_ranking` (el "+657" que Google enseña en su web
 * pero NO incluye en el CSV exportado): a partir de la segunda
 * importacion la tendencia la calcula el sistema, con historia propia.
 */
export class ProspectosCatalogo1788892836041 implements MigrationInterface {
  name = 'ProspectosCatalogo1788892836041';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "prospectos_estado_enum" AS ENUM ('detectado', 'evaluando', 'aprobado', 'comprado', 'descartado')`,
    );
    await queryRunner.query(
      `CREATE TYPE "prospectos_fuente_enum" AS ENUM ('merchant_center', 'mercado_libre', 'amazon', 'tiktok', 'temu', 'otro')`,
    );

    await queryRunner.query(`
      CREATE TABLE "prospectos" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "nombre" varchar(300) NOT NULL,
        "marca" varchar(120),
        "gtin" varchar(60),
        "foto_url" varchar(500),
        "notas" text,

        -- Señal de demanda
        "fuente" "prospectos_fuente_enum" NOT NULL DEFAULT 'otro',
        "fuente_detalle" varchar(255),
        "disponibilidad" varchar(60),
        "ranking_popularidad" integer,
        "ranking_anterior" integer,
        "cambio_ranking" integer,
        "fecha_senal" date,

        -- Precio al que YA se vende (lo que paga el mercado)
        "precio_mercado_min" numeric(12,2),
        "precio_mercado_max" numeric(12,2),
        "precio_mercado" numeric(12,2),

        -- Opcion de compra encontrada
        "proveedor_id" uuid,
        "url_compra" varchar(500),
        "precio_paquete" numeric(12,2),
        "piezas_paquete" integer NOT NULL DEFAULT 1,

        -- Costos estimados para el filtro financiero
        "empaque" numeric(12,2) NOT NULL DEFAULT 0,
        "envio" numeric(12,2) NOT NULL DEFAULT 0,
        "comision_pct" numeric(5,4) NOT NULL DEFAULT 0,
        "merma_pct" numeric(5,4) NOT NULL DEFAULT 0,
        "margen_objetivo_pct" numeric(5,4) NOT NULL DEFAULT 0.5,

        -- Decision
        "estado" "prospectos_estado_enum" NOT NULL DEFAULT 'detectado',
        "motivo_decision" text,
        "producto_id" uuid,

        "creado_en" timestamptz NOT NULL DEFAULT now(),
        "actualizado_en" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_prospectos" PRIMARY KEY ("id"),
        CONSTRAINT "FK_prospectos_proveedor" FOREIGN KEY ("proveedor_id") REFERENCES "proveedores"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_prospectos_producto" FOREIGN KEY ("producto_id") REFERENCES "productos"("id") ON DELETE SET NULL,
        CONSTRAINT "CHK_prospectos_piezas" CHECK ("piezas_paquete" >= 1)
      )
    `);

    await queryRunner.query(`CREATE INDEX "IDX_prospectos_estado" ON "prospectos" ("estado")`);
    await queryRunner.query(`CREATE INDEX "IDX_prospectos_fuente" ON "prospectos" ("fuente")`);
    // Reimportar el CSV de la misma fuente actualiza la fila existente en
    // vez de duplicarla (y asi se puede calcular el cambio de ranking).
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_prospectos_fuente_nombre" ON "prospectos" ("fuente", lower("nombre"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "prospectos"`);
    await queryRunner.query(`DROP TYPE "prospectos_fuente_enum"`);
    await queryRunner.query(`DROP TYPE "prospectos_estado_enum"`);
  }
}
