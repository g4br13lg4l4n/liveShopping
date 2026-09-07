import { describe, it, expect } from 'vitest';
import {
  calcularMargen,
  calcularPrecioSugerido,
  clasificarMargen,
  ETIQUETAS_MARGEN,
  type NivelMargen,
} from './pricing.util.js';

describe('pricing.util', () => {
  describe('calcularMargen', () => {
    it('resta costo, empaque, envio, comision (sobre precio) y merma (sobre costo)', () => {
      const resultado = calcularMargen(100, {
        costoUnitario: 40,
        empaque: 5,
        envio: 5,
        comisionPct: 0.1, // 10% de 100 = 10
        descuentoEsperadoPct: 0,
        mermaPct: 0.05, // 5% de 40 = 2
      });

      // 100 - 40 - 5 - 10 - 5 - 0 - 2 = 38
      expect(resultado.margen).toBeCloseTo(38);
      expect(resultado.margenPct).toBeCloseTo(0.38);
      expect(resultado.comision).toBeCloseTo(10);
      expect(resultado.merma).toBeCloseTo(2);
    });

    it('con precio de venta 0 el margen % es 0 (no divide entre cero)', () => {
      const resultado = calcularMargen(0, {
        costoUnitario: 10,
        empaque: 0,
        envio: 0,
        comisionPct: 0,
        descuentoEsperadoPct: 0,
        mermaPct: 0,
      });
      expect(resultado.margenPct).toBe(0);
    });
  });

  describe('calcularPrecioSugerido', () => {
    it('despeja un precio que, evaluado de vuelta, alcanza el margen objetivo', () => {
      const costos = {
        costoUnitario: 40,
        empaque: 5,
        envio: 5,
        comisionPct: 0.1,
        descuentoEsperadoPct: 0,
        mermaPct: 0.05,
      };
      const precio = calcularPrecioSugerido(costos, 0.5);
      expect(precio).not.toBeNull();

      const { margenPct } = calcularMargen(precio as number, costos);
      expect(margenPct).toBeCloseTo(0.5, 2);
    });

    it('devuelve null cuando el objetivo es matematicamente inalcanzable', () => {
      const precio = calcularPrecioSugerido(
        { costoUnitario: 10, empaque: 0, envio: 0, comisionPct: 0.6, descuentoEsperadoPct: 0.3, mermaPct: 0 },
        0.2, // 0.6 + 0.3 + 0.2 >= 1 -> denominador <= 0
      );
      expect(precio).toBeNull();
    });
  });

  describe('clasificarMargen', () => {
    // Reglas del negocio: <30% evitar, 30-40% aceptable, 40-60% optimo, >60% excelente.
    it.each([
      [0.1, 'bajo_minimo'],
      [0.29, 'bajo_minimo'],
      [0.3, 'aceptable'],
      [0.39, 'aceptable'],
      [0.4, 'optimo'],
      [0.6, 'optimo'],
      [0.61, 'excelente'],
      [1, 'excelente'],
    ] as const)('%p%% se clasifica como %s', (margenPct, esperado) => {
      expect(clasificarMargen(margenPct)).toBe(esperado);
    });
  });

  describe('ETIQUETAS_MARGEN', () => {
    it('tiene una etiqueta legible para cada nivel de NivelMargen', () => {
      const niveles: NivelMargen[] = ['bajo_minimo', 'aceptable', 'optimo', 'excelente'];
      for (const nivel of niveles) {
        expect(typeof ETIQUETAS_MARGEN[nivel]).toBe('string');
        expect(ETIQUETAS_MARGEN[nivel].length).toBeGreaterThan(0);
      }
    });
  });
});
