import { describe, it, expect, vi } from 'vitest';
import { ReportesService } from './reportes.service.js';

function dataSourceQueDevuelve(...respuestas: unknown[][]) {
  const query = vi.fn();
  for (const respuesta of respuestas) query.mockResolvedValueOnce(respuesta);
  return { query };
}

describe('ReportesService', () => {
  describe('productosGanadores', () => {
    it('calcula margenPctPromedio y clasifica el producto segun el mismo umbral que el catalogo', async () => {
      const dataSource = dataSourceQueDevuelve([
        {
          productoId: 'p1',
          sku: 'SKU-1',
          nombre: 'Arbolito navideno',
          unidadesVendidas: '10',
          ingresoTotal: '1000.00',
          costoTotal: '400.00',
          gananciaTotal: '450.00', // 45% de margen -> "optimo"
          pedidosDistintos: '5',
          clientesDistintos: '4',
          livesDistintos: '2',
        },
      ]);
      const service = new ReportesService(dataSource as never);

      const [resultado] = await service.productosGanadores();

      expect(resultado.margenPctPromedio).toBeCloseTo(0.45);
      expect(resultado.clasificacion).toBe('optimo');
      expect(resultado.etiquetaClasificacion).toEqual(expect.any(String));
      expect(resultado.ingresoTotal).toBe(1000);
      expect(resultado.unidadesVendidas).toBe(10);
    });

    it('con ingreso total 0 no divide entre cero (margen 0)', async () => {
      const dataSource = dataSourceQueDevuelve([
        {
          productoId: 'p1',
          sku: 'SKU-1',
          nombre: 'X',
          unidadesVendidas: '0',
          ingresoTotal: '0',
          costoTotal: '0',
          gananciaTotal: '0',
          pedidosDistintos: '0',
          clientesDistintos: '0',
          livesDistintos: '0',
        },
      ]);
      const service = new ReportesService(dataSource as never);

      const [resultado] = await service.productosGanadores();

      expect(resultado.margenPctPromedio).toBe(0);
      expect(resultado.clasificacion).toBe('bajo_minimo');
    });

    it('pasa el rango de fechas y el limite como parametros parametrizados de la consulta', async () => {
      const dataSource = dataSourceQueDevuelve([]);
      const service = new ReportesService(dataSource as never);

      await service.productosGanadores('2026-01-01', '2026-01-31', 5);

      expect(dataSource.query).toHaveBeenCalledWith(
        expect.stringContaining('pedido_items'),
        ['2026-01-01', '2026-01-31', 5],
      );
    });
  });

  describe('reposicionSugerida', () => {
    it('sugiere reponer solo cuando la venta esperada supera el stock actual', async () => {
      const dataSource = dataSourceQueDevuelve([
        {
          productoId: 'p1',
          sku: 'SKU-1',
          nombre: 'Necesita reponer',
          stockDisponible: '5',
          unidadesVendidasPeriodo: '60', // 60/30 dias = 2/dia
        },
        {
          productoId: 'p2',
          sku: 'SKU-2',
          nombre: 'Con stock de sobra',
          stockDisponible: '1000',
          unidadesVendidasPeriodo: '30',
        },
      ]);
      const service = new ReportesService(dataSource as never);

      const resultado = await service.reposicionSugerida(30, 14);

      // p1: ceil(2 * 14) - 5 = 28 - 5 = 23 -> se sugiere
      // p2: venta diaria 1/dia, ceil(1*14) - 1000 < 0 -> se filtra (no se sugiere)
      expect(resultado).toHaveLength(1);
      expect(resultado[0].productoId).toBe('p1');
      expect(resultado[0].unidadesSugeridas).toBe(23);
    });

    it('ordena de mayor a menor urgencia de reposicion', async () => {
      const dataSource = dataSourceQueDevuelve([
        { productoId: 'bajo', sku: 'B', nombre: 'B', stockDisponible: '0', unidadesVendidasPeriodo: '30' },
        { productoId: 'alto', sku: 'A', nombre: 'A', stockDisponible: '0', unidadesVendidasPeriodo: '300' },
      ]);
      const service = new ReportesService(dataSource as never);

      const resultado = await service.reposicionSugerida(30, 14);

      expect(resultado.map((r) => r.productoId)).toEqual(['alto', 'bajo']);
    });
  });

  describe('desempenoPorPlataforma', () => {
    it('cruza canales con su plataforma de live equivalente (live_tiktok -> tiktok)', async () => {
      const dataSource = dataSourceQueDevuelve(
        [
          {
            canal: 'live_tiktok',
            pedidos: '10',
            unidadesVendidas: '20',
            ventasTotales: '2000',
            gananciaTotal: '800',
          },
        ],
        [{ plataforma: 'tiktok', total: '4' }],
      );
      const service = new ReportesService(dataSource as never);

      const [resultado] = await service.desempenoPorPlataforma();

      expect(resultado.livesRealizados).toBe(4);
      expect(resultado.conversionPedidosPorLive).toBe(2.5); // 10 pedidos / 4 lives
      expect(resultado.ticketPromedio).toBe(200); // 2000 / 10
    });

    it('no inventa conversion para canales sin plataforma de live equivalente (whatsapp)', async () => {
      const dataSource = dataSourceQueDevuelve(
        [
          {
            canal: 'whatsapp',
            pedidos: '3',
            unidadesVendidas: '5',
            ventasTotales: '300',
            gananciaTotal: '100',
          },
        ],
        [],
      );
      const service = new ReportesService(dataSource as never);

      const [resultado] = await service.desempenoPorPlataforma();

      expect(resultado.livesRealizados).toBeNull();
      expect(resultado.conversionPedidosPorLive).toBeNull();
    });

    it('no divide entre cero cuando hay canal pero cero pedidos', async () => {
      const dataSource = dataSourceQueDevuelve(
        [{ canal: 'otro', pedidos: '0', unidadesVendidas: '0', ventasTotales: '0', gananciaTotal: '0' }],
        [],
      );
      const service = new ReportesService(dataSource as never);

      const [resultado] = await service.desempenoPorPlataforma();

      expect(resultado.ticketPromedio).toBe(0);
    });
  });
});
