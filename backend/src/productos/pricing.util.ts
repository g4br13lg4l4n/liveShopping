/**
 * Filtro financiero minimo (pedido explicito del negocio).
 *
 * Supuestos de unidades, documentados aqui porque el negocio no los fijo
 * de forma explicita al pedir la formula:
 *   - costoUnitario, empaque, envio: montos fijos en la moneda del negocio.
 *   - comisionPct, descuentoEsperadoPct, margenObjetivoPct: fracciones de
 *     0 a 1 sobre el PRECIO DE VENTA (ej. 0.05 = 5%).
 *   - mermaPct: fraccion de 0 a 1 sobre el COSTO del producto (perdida o
 *     devolucion esperada, valorada a costo, no a precio de venta).
 *
 * Formulas (tal como las especifico el negocio):
 *   Margen   = precio_venta - costo - empaque - comision - envio - descuento - merma
 *   Margen % = margen / precio_venta
 */

export interface FiltroFinancieroInput {
  costoUnitario: number;
  empaque: number;
  envio: number;
  comisionPct: number;
  descuentoEsperadoPct: number;
  mermaPct: number;
}

export interface ResultadoMargen {
  precioVenta: number;
  margen: number;
  margenPct: number;
  comision: number;
  descuento: number;
  merma: number;
}

/** Calcula margen absoluto y porcentual para un precio de venta dado. */
export function calcularMargen(
  precioVenta: number,
  costos: FiltroFinancieroInput,
): ResultadoMargen {
  const comision = precioVenta * costos.comisionPct;
  const descuento = precioVenta * costos.descuentoEsperadoPct;
  const merma = costos.costoUnitario * costos.mermaPct;

  const margen =
    precioVenta -
    costos.costoUnitario -
    costos.empaque -
    comision -
    costos.envio -
    descuento -
    merma;

  const margenPct = precioVenta > 0 ? margen / precioVenta : 0;

  return { precioVenta, margen, margenPct, comision, descuento, merma };
}

/**
 * Despeja precio_venta de la formula de margen para un margen objetivo dado.
 * Devuelve null si el objetivo es matematicamente inalcanzable con estos
 * costos (comisiones + descuento + margen objetivo suman 100% o mas).
 */
export function calcularPrecioSugerido(
  costos: FiltroFinancieroInput,
  margenObjetivoPct: number,
): number | null {
  const denominador =
    1 - costos.comisionPct - costos.descuentoEsperadoPct - margenObjetivoPct;

  if (denominador <= 0) return null;

  const numerador =
    costos.costoUnitario * (1 + costos.mermaPct) + costos.empaque + costos.envio;

  const precio = numerador / denominador;
  return Math.round(precio * 100) / 100;
}

export type NivelMargen = 'bajo_minimo' | 'aceptable' | 'optimo' | 'excelente';

/**
 * Clasifica un margen segun la regla practica del negocio:
 *  - < 30%: evitar.
 *  - 30% - 40%: aceptable, normalmente solo como gancho de combo.
 *  - 40% - 60%: rango objetivo para productos de impulso.
 *  - > 60%: excelente.
 */
export function clasificarMargen(margenPct: number): NivelMargen {
  if (margenPct < 0.3) return 'bajo_minimo';
  if (margenPct < 0.4) return 'aceptable';
  if (margenPct <= 0.6) return 'optimo';
  return 'excelente';
}

/** Etiquetas legibles para cada nivel, usadas en reportes y en el catalogo. */
export const ETIQUETAS_MARGEN: Record<NivelMargen, string> = {
  bajo_minimo: 'Bajo el minimo (evitar)',
  aceptable: 'Aceptable (solo como gancho)',
  optimo: 'Optimo para impulso',
  excelente: 'Excelente',
};
