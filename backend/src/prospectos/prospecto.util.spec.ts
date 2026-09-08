import { describe, it, expect } from 'vitest';
import { evaluarProspecto, type CostosProspecto } from './prospecto.util.js';

function costos(overrides: Partial<CostosProspecto> = {}): CostosProspecto {
  return {
    precioPaquete: null,
    piezasPaquete: 1,
    empaque: 0,
    envio: 0,
    comisionPct: 0,
    mermaPct: 0,
    margenObjetivoPct: 0.5,
    precioMercado: null,
    ...overrides,
  };
}

describe('evaluarProspecto', () => {
  // Caso real que origino la funcionalidad: regulador de voltaje detectado
  // en Merchant Center (Casa y jardin, MX) a ~$284 de precio de mercado,
  // encontrado en Amazon en paquete de 5 piezas por $626.05.
  const regulador = costos({
    precioPaquete: 626.05,
    piezasPaquete: 5,
    empaque: 5,
    envio: 30,
    precioMercado: 284,
    margenObjetivoPct: 0.5,
  });

  it('saca el costo por pieza del precio del paquete', () => {
    expect(evaluarProspecto(regulador).costoUnitario).toBe(125.21);
  });

  it('calcula el margen vendiendo al precio que paga el mercado', () => {
    const e = evaluarProspecto(regulador);

    // 284 - 125.21 - 5 - 30 = 123.79
    expect(e.margenEnMercado).toBe(123.79);
    expect(e.margenPctEnMercado).toBeCloseTo(0.4359, 4);
    expect(e.nivel).toBe('optimo');
  });

  it('avisa cuando el margen objetivo exige vender por encima del mercado', () => {
    const e = evaluarProspecto(regulador);

    // Para un 50% habria que vender a (125.21 + 5 + 30) / 0.5 = 320.42,
    // pero el mercado paga 284: el producto sirve, el objetivo no se cumple.
    expect(e.precioSugerido).toBe(320.42);
    expect(e.alcanzaMargenObjetivo).toBe(false);
    expect(e.diferenciaVsMercado).toBe(36.42);
  });

  it('confirma el objetivo cuando el precio sugerido cabe en el mercado', () => {
    const e = evaluarProspecto({ ...regulador, margenObjetivoPct: 0.4 });

    // (125.21 + 35) / 0.6 = 267.02, por debajo de los 284 del mercado.
    expect(e.precioSugerido).toBe(267.02);
    expect(e.alcanzaMargenObjetivo).toBe(true);
    expect(e.diferenciaVsMercado).toBeLessThan(0);
  });

  it('reporta la inversion que exige el paquete completo', () => {
    expect(evaluarProspecto(regulador).inversionPaquete).toBe(626.05);
  });

  it('no evalua nada si todavia no se captura el precio de compra', () => {
    const e = evaluarProspecto(costos({ precioMercado: 284 }));

    expect(e.costoUnitario).toBeNull();
    expect(e.margenEnMercado).toBeNull();
    expect(e.nivel).toBeNull();
  });

  it('da el costo por pieza aunque aun no se sepa el precio de mercado', () => {
    const e = evaluarProspecto(costos({ precioPaquete: 626.05, piezasPaquete: 5 }));

    expect(e.costoUnitario).toBe(125.21);
    expect(e.margenEnMercado).toBeNull();
    expect(e.alcanzaMargenObjetivo).toBeNull();
  });

  it('marca margen negativo cuando el mercado paga menos que el costo', () => {
    const e = evaluarProspecto({ ...regulador, precioMercado: 120 });

    expect(e.margenEnMercado).toBeLessThan(0);
    expect(e.nivel).toBe('bajo_minimo');
  });
});
