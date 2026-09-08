import {
  calcularMargen,
  calcularPrecioSugerido,
  clasificarMargen,
  ETIQUETAS_MARGEN,
  type NivelMargen,
} from '../productos/pricing.util.js';

/**
 * Evaluacion financiera de un producto que TODAVIA no se compra.
 *
 * El catalogo de Productos calcula del costo hacia el precio ("me cuesta X,
 * quiero 50%, entonces cobro Y"). Para decidir una COMPRA la pregunta va al
 * reves: "el mercado paga $284, ¿me alcanza el margen comprando a $125?".
 * Al mercado no le importa tu costo, asi que un prospecto se juzga contra
 * el precio al que ya se esta vendiendo, no contra el precio que a uno le
 * gustaria cobrar.
 */

export interface CostosProspecto {
  /** Lo que cuesta el paquete completo tal como lo vende el proveedor. */
  precioPaquete: number | null;
  /** Piezas que trae ese paquete (las ofertas suelen ser de 3, 5, 10...). */
  piezasPaquete: number;
  empaque: number;
  envio: number;
  comisionPct: number;
  mermaPct: number;
  margenObjetivoPct: number;
  /** Lo que el mercado ya esta pagando por una pieza. */
  precioMercado: number | null;
}

export interface EvaluacionProspecto {
  /** precioPaquete / piezasPaquete. Null si aun no se capturo el costo. */
  costoUnitario: number | null;
  /** Ganancia por pieza vendiendo al precio de mercado. */
  margenEnMercado: number | null;
  margenPctEnMercado: number | null;
  nivel: NivelMargen | null;
  etiquetaNivel: string | null;
  /** Precio al que habria que vender para alcanzar el margen objetivo.
   * Null si con esos costos el objetivo es inalcanzable. */
  precioSugerido: number | null;
  /**
   * El semaforo que decide la compra: si el precio sugerido queda POR
   * ENCIMA de lo que paga el mercado, no se puede tener ese margen sin
   * salirse de precio. No significa que el producto sea malo (el margen
   * real puede seguir siendo bueno), significa que hay que bajar la
   * expectativa o negociar mejor el costo.
   */
  alcanzaMargenObjetivo: boolean | null;
  /** Cuanto hay que ceder: precioSugerido - precioMercado (positivo = te pasas). */
  diferenciaVsMercado: number | null;
  /** Inversion necesaria para traer el paquete completo. */
  inversionPaquete: number | null;
}

function redondear(valor: number): number {
  return Math.round(valor * 100) / 100;
}

export function evaluarProspecto(costos: CostosProspecto): EvaluacionProspecto {
  const vacia: EvaluacionProspecto = {
    costoUnitario: null,
    margenEnMercado: null,
    margenPctEnMercado: null,
    nivel: null,
    etiquetaNivel: null,
    precioSugerido: null,
    alcanzaMargenObjetivo: null,
    diferenciaVsMercado: null,
    inversionPaquete: null,
  };

  // Sin costo no hay nada que evaluar: un prospecto recien detectado puede
  // vivir sin precio de compra hasta que se encuentre una oferta.
  if (costos.precioPaquete === null || costos.piezasPaquete < 1) return vacia;

  const costoUnitario = redondear(costos.precioPaquete / costos.piezasPaquete);
  const insumos = {
    costoUnitario,
    empaque: costos.empaque,
    envio: costos.envio,
    comisionPct: costos.comisionPct,
    descuentoEsperadoPct: 0,
    mermaPct: costos.mermaPct,
  };

  const precioSugerido = calcularPrecioSugerido(insumos, costos.margenObjetivoPct);

  if (costos.precioMercado === null) {
    return {
      ...vacia,
      costoUnitario,
      precioSugerido,
      inversionPaquete: redondear(costos.precioPaquete),
    };
  }

  const { margen, margenPct } = calcularMargen(costos.precioMercado, insumos);
  const nivel = clasificarMargen(margenPct);

  return {
    costoUnitario,
    margenEnMercado: redondear(margen),
    margenPctEnMercado: Math.round(margenPct * 10000) / 10000,
    nivel,
    etiquetaNivel: ETIQUETAS_MARGEN[nivel],
    precioSugerido,
    alcanzaMargenObjetivo: precioSugerido !== null && precioSugerido <= costos.precioMercado,
    diferenciaVsMercado:
      precioSugerido !== null ? redondear(precioSugerido - costos.precioMercado) : null,
    inversionPaquete: redondear(costos.precioPaquete),
  };
}
