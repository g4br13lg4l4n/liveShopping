/**
 * Espejo en el frontend de las formulas del backend (productos/pricing.util.ts)
 * para mostrar el precio sugerido y el badge de margen EN VIVO mientras se
 * captura un producto o un pedido, sin esperar una vuelta al servidor. El
 * backend siempre vuelve a calcular y es la fuente de verdad; esto es solo
 * para la experiencia de captura.
 */
export interface FiltroFinancieroInput {
  costoUnitario: number;
  empaque: number;
  envio: number;
  comisionPct: number;
  descuentoEsperadoPct: number;
  mermaPct: number;
}

export function calcularMargen(precioVenta: number, costos: FiltroFinancieroInput) {
  const comision = precioVenta * costos.comisionPct;
  const descuento = precioVenta * costos.descuentoEsperadoPct;
  const merma = costos.costoUnitario * costos.mermaPct;
  const margen =
    precioVenta - costos.costoUnitario - costos.empaque - comision - costos.envio - descuento - merma;
  const margenPct = precioVenta > 0 ? margen / precioVenta : 0;
  return { margen, margenPct };
}

export function calcularPrecioSugerido(costos: FiltroFinancieroInput, margenObjetivoPct: number): number | null {
  const denominador = 1 - costos.comisionPct - costos.descuentoEsperadoPct - margenObjetivoPct;
  if (denominador <= 0) return null;
  const numerador = costos.costoUnitario * (1 + costos.mermaPct) + costos.empaque + costos.envio;
  return Math.round((numerador / denominador) * 100) / 100;
}

export type NivelMargen = 'bajo_minimo' | 'aceptable' | 'optimo' | 'excelente';

export function clasificarMargen(margenPct: number): NivelMargen {
  if (margenPct < 0.3) return 'bajo_minimo';
  if (margenPct < 0.4) return 'aceptable';
  if (margenPct <= 0.6) return 'optimo';
  return 'excelente';
}

export const ETIQUETAS_MARGEN: Record<NivelMargen, string> = {
  bajo_minimo: 'Bajo el minimo (evitar)',
  aceptable: 'Aceptable (solo como gancho)',
  optimo: 'Optimo para impulso',
  excelente: 'Excelente',
};
