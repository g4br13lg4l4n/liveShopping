import { parsearReporteMerchantCenter } from './merchant-center.util';

// Reproduce el formato real del export: dos lineas de metadatos y campos
// separados por tabulador.
const REPORTE = [
  'Nombre: Productos y marcas que compran los clientes en Google',
  'Filtros: País = MX;Categoría = Casa y jardín;Periodo = W20260817',
  'Clasificación de popularidad\tTítulo\tMarca\tDisponibilidad\tIntervalo de precios mínimo\tIntervalo de precios máximo\tMoneda del intervalo de precios\tGTINs',
  '1\tOwala Freesip Acero Inoxidable\tOwala\tSugerencia de marca\t299\t2200\tMXN\t00840467315862 00840467303104',
  '1001\t1800w regulador de voltaje para refrigerador\t\tDesconocido\t284\t284\tMXN\t',
].join('\n');

describe('parsearReporteMerchantCenter', () => {
  it('usa la linea de filtros como contexto de la señal', () => {
    expect(parsearReporteMerchantCenter(REPORTE).fuenteDetalle).toBe(
      'MX · Casa y jardín · W20260817',
    );
  });

  it('lee las filas saltandose los metadatos', () => {
    const { filas } = parsearReporteMerchantCenter(REPORTE);

    expect(filas).toHaveLength(2);
    expect(filas[0].nombre).toBe('Owala Freesip Acero Inoxidable');
    expect(filas[0].rankingPopularidad).toBe(1);
    expect(filas[0].precioMercadoMin).toBe(299);
    expect(filas[0].precioMercadoMax).toBe(2200);
  });

  it('se queda con el primer GTIN cuando vienen varios', () => {
    expect(parsearReporteMerchantCenter(REPORTE).filas[0].gtin).toBe('00840467315862');
  });

  it('tolera columnas vacias (marca y GTIN sin dato)', () => {
    const fila = parsearReporteMerchantCenter(REPORTE).filas[1];

    expect(fila.nombre).toBe('1800w regulador de voltaje para refrigerador');
    expect(fila.marca).toBeUndefined();
    expect(fila.gtin).toBeUndefined();
    expect(fila.precioMercadoMin).toBe(284);
  });

  it('ignora el BOM que deja la decodificacion UTF-16', () => {
    const { filas } = parsearReporteMerchantCenter('﻿' + REPORTE);
    expect(filas).toHaveLength(2);
  });

  it('encuentra las columnas aunque cambien de orden', () => {
    const invertido = [
      'Filtros: País = MX',
      'Título\tClasificación de popularidad\tIntervalo de precios mínimo',
      'Cortinas de lino\t42\t150',
    ].join('\n');

    const fila = parsearReporteMerchantCenter(invertido).filas[0];
    expect(fila.nombre).toBe('Cortinas de lino');
    expect(fila.rankingPopularidad).toBe(42);
    expect(fila.precioMercadoMin).toBe(150);
  });
});
