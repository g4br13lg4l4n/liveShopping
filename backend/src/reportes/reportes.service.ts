import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { clasificarMargen, ETIQUETAS_MARGEN } from '../productos/pricing.util.js';

export interface ProductoGanador {
  productoId: string;
  sku: string;
  nombre: string;
  unidadesVendidas: number;
  ingresoTotal: number;
  costoTotal: number;
  gananciaTotal: number;
  margenPctPromedio: number;
  pedidosDistintos: number;
  clientesDistintos: number;
  livesDistintos: number;
  clasificacion: string;
  etiquetaClasificacion: string;
}

export interface ReposicionSugerida {
  productoId: string;
  sku: string;
  nombre: string;
  stockDisponible: number;
  unidadesVendidasPeriodo: number;
  ventaDiariaPromedio: number;
  unidadesSugeridas: number;
}

export interface DesempenoPlataforma {
  canal: string;
  pedidos: number;
  unidadesVendidas: number;
  ventasTotales: number;
  gananciaTotal: number;
  ticketPromedio: number;
  livesRealizados: number | null;
  conversionPedidosPorLive: number | null;
}

/**
 * Reportes de solo lectura. Nada aqui se guarda: todo se calcula al
 * momento a partir de pedidos/pedido_items/lives ya existentes, siguiendo
 * la misma regla del resto del sistema (nunca duplicar una verdad que se
 * puede derivar). La formula de margen por linea replica exactamente
 * productos/pricing.util.ts (sin descuento esperado, igual que en el
 * resumen financiero de un pedido).
 */
@Injectable()
export class ReportesService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async productosGanadores(desde?: string, hasta?: string, limite = 20): Promise<ProductoGanador[]> {
    const filas = await this.dataSource.query(
      `
      SELECT
        producto.id AS "productoId",
        producto.sku AS sku,
        producto.nombre AS nombre,
        SUM(item.cantidad) AS "unidadesVendidas",
        SUM(item.cantidad * item.precio_unitario_vendido) AS "ingresoTotal",
        SUM(item.cantidad * item.costo_unitario_snapshot) AS "costoTotal",
        SUM(
          item.cantidad * (
            item.precio_unitario_vendido
            - item.costo_unitario_snapshot
            - item.empaque_snapshot
            - item.envio_snapshot
            - (item.precio_unitario_vendido * item.comision_pct_snapshot)
            - (item.costo_unitario_snapshot * item.merma_pct_snapshot)
          )
        ) AS "gananciaTotal",
        COUNT(DISTINCT item.pedido_id) AS "pedidosDistintos",
        COUNT(DISTINCT pedido.cliente_id) AS "clientesDistintos",
        COUNT(DISTINCT pedido.live_id) AS "livesDistintos"
      FROM pedido_items item
      INNER JOIN pedidos pedido ON pedido.id = item.pedido_id
      INNER JOIN productos producto ON producto.id = item.producto_id
      WHERE pedido.estado != 'cancelado'
        AND ($1::timestamptz IS NULL OR pedido.creado_en >= $1)
        AND ($2::timestamptz IS NULL OR pedido.creado_en <= $2)
      GROUP BY producto.id, producto.sku, producto.nombre
      ORDER BY "gananciaTotal" DESC
      LIMIT $3
      `,
      [desde ?? null, hasta ?? null, limite],
    );

    return filas.map((fila: Record<string, string>) => {
      const ingresoTotal = Number(fila.ingresoTotal);
      const gananciaTotal = Number(fila.gananciaTotal);
      const margenPctPromedio = ingresoTotal > 0 ? gananciaTotal / ingresoTotal : 0;
      const nivel = clasificarMargen(margenPctPromedio);
      return {
        productoId: fila.productoId,
        sku: fila.sku,
        nombre: fila.nombre,
        unidadesVendidas: Number(fila.unidadesVendidas),
        ingresoTotal: Math.round(ingresoTotal * 100) / 100,
        costoTotal: Math.round(Number(fila.costoTotal) * 100) / 100,
        gananciaTotal: Math.round(gananciaTotal * 100) / 100,
        margenPctPromedio: Math.round(margenPctPromedio * 10000) / 10000,
        pedidosDistintos: Number(fila.pedidosDistintos),
        clientesDistintos: Number(fila.clientesDistintos),
        livesDistintos: Number(fila.livesDistintos),
        clasificacion: nivel,
        etiquetaClasificacion: ETIQUETAS_MARGEN[nivel],
      };
    });
  }

  /**
   * unidades_a_reponer = (venta_diaria_promedio x dias_cobertura) - stock_actual.
   * Es una SUGERENCIA a partir de la velocidad de venta reciente, no una
   * orden de compra: no considera temporada, tendencia ni minimos del
   * proveedor (eso lo decide el negocio).
   */
  async reposicionSugerida(diasHistorial = 30, diasCobertura = 14): Promise<ReposicionSugerida[]> {
    const desde = new Date();
    desde.setDate(desde.getDate() - diasHistorial);

    const filas = await this.dataSource.query(
      `
      SELECT
        producto.id AS "productoId",
        producto.sku AS sku,
        producto.nombre AS nombre,
        producto.stock_disponible AS "stockDisponible",
        COALESCE(SUM(item.cantidad), 0) AS "unidadesVendidasPeriodo"
      FROM productos producto
      JOIN estados_producto estado ON estado.id = producto.estado_id
      LEFT JOIN pedido_items item ON item.producto_id = producto.id
      LEFT JOIN pedidos pedido
        ON pedido.id = item.pedido_id
        AND pedido.estado != 'cancelado'
        AND pedido.creado_en >= $1
      WHERE estado.disponible_para_venta = true
      GROUP BY producto.id, producto.sku, producto.nombre, producto.stock_disponible
      `,
      [desde],
    );

    return filas
      .map((fila: Record<string, string>) => {
        const unidadesVendidasPeriodo = Number(fila.unidadesVendidasPeriodo);
        const ventaDiariaPromedio = unidadesVendidasPeriodo / diasHistorial;
        const stockDisponible = Number(fila.stockDisponible);
        const unidadesSugeridas = Math.max(
          0,
          Math.ceil(ventaDiariaPromedio * diasCobertura) - stockDisponible,
        );
        return {
          productoId: fila.productoId,
          sku: fila.sku,
          nombre: fila.nombre,
          stockDisponible,
          unidadesVendidasPeriodo,
          ventaDiariaPromedio: Math.round(ventaDiariaPromedio * 100) / 100,
          unidadesSugeridas,
        };
      })
      .filter((r: ReposicionSugerida) => r.unidadesSugeridas > 0)
      .sort((a: ReposicionSugerida, b: ReposicionSugerida) => b.unidadesSugeridas - a.unidadesSugeridas);
  }

  /**
   * Desempeno por canal de venta. La tasa de conversion (pedidos / lives)
   * solo se calcula para los canales que tienen una plataforma de Live
   * equivalente (live_tiktok, facebook, instagram); whatsapp y otro no
   * tienen ese cruce y quedan como null en vez de inventar un numero.
   */
  async desempenoPorPlataforma(desde?: string, hasta?: string): Promise<DesempenoPlataforma[]> {
    const filas = await this.dataSource.query(
      `
      SELECT
        pedido.canal AS canal,
        COUNT(DISTINCT pedido.id) AS pedidos,
        SUM(item.cantidad) AS "unidadesVendidas",
        SUM(item.cantidad * item.precio_unitario_vendido) AS "ventasTotales",
        SUM(
          item.cantidad * (
            item.precio_unitario_vendido
            - item.costo_unitario_snapshot
            - item.empaque_snapshot
            - item.envio_snapshot
            - (item.precio_unitario_vendido * item.comision_pct_snapshot)
            - (item.costo_unitario_snapshot * item.merma_pct_snapshot)
          )
        ) AS "gananciaTotal"
      FROM pedidos pedido
      INNER JOIN pedido_items item ON item.pedido_id = pedido.id
      WHERE pedido.estado != 'cancelado'
        AND ($1::timestamptz IS NULL OR pedido.creado_en >= $1)
        AND ($2::timestamptz IS NULL OR pedido.creado_en <= $2)
      GROUP BY pedido.canal
      ORDER BY "ventasTotales" DESC
      `,
      [desde ?? null, hasta ?? null],
    );

    const mapaCanalPlataforma: Record<string, string> = {
      live_tiktok: 'tiktok',
      facebook: 'facebook',
      instagram: 'instagram',
    };

    const conteoLives = await this.dataSource.query(
      `
      SELECT plataforma, COUNT(*) AS total
      FROM lives
      WHERE ($1::timestamptz IS NULL OR fecha >= $1)
        AND ($2::timestamptz IS NULL OR fecha <= $2)
      GROUP BY plataforma
      `,
      [desde ?? null, hasta ?? null],
    );
    const livesPorPlataforma = new Map<string, number>(
      conteoLives.map((f: { plataforma: string; total: string }) => [f.plataforma, Number(f.total)]),
    );

    return filas.map((fila: Record<string, string>) => {
      const pedidos = Number(fila.pedidos);
      const ventasTotales = Number(fila.ventasTotales);
      const plataformaEquivalente = mapaCanalPlataforma[fila.canal];
      const livesRealizados = plataformaEquivalente
        ? (livesPorPlataforma.get(plataformaEquivalente) ?? 0)
        : null;

      return {
        canal: fila.canal,
        pedidos,
        unidadesVendidas: Number(fila.unidadesVendidas),
        ventasTotales: Math.round(ventasTotales * 100) / 100,
        gananciaTotal: Math.round(Number(fila.gananciaTotal) * 100) / 100,
        ticketPromedio: pedidos > 0 ? Math.round((ventasTotales / pedidos) * 100) / 100 : 0,
        livesRealizados,
        conversionPedidosPorLive:
          livesRealizados && livesRealizados > 0
            ? Math.round((pedidos / livesRealizados) * 100) / 100
            : null,
      };
    });
  }
}
