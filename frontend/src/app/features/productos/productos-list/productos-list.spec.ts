import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ProductosList } from './productos-list';

/**
 * El precio sugerido se calcula en un computed(), pero los valores vienen
 * de un formulario reactivo (que no es un signal). Estas pruebas cubren
 * que la sugerencia REACCIONE a lo que se escribe: el bug original dejaba
 * el banner congelado en "$0.00 - margen 0%" con los valores del
 * formulario vacio, aunque se capturaran costos reales.
 */
describe('ProductosList - precio sugerido', () => {
  function crear() {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    return TestBed.createComponent(ProductosList).componentInstance;
  }

  it('recalcula la sugerencia con lo que se captura en el formulario', () => {
    const comp = crear();

    // Paraguas: costo 319.99 + empaque 1 + envio 10 = 330.99, sin comision
    // ni merma y con 50% de margen objetivo -> 330.99 / 0.5 = 661.98
    comp.form.patchValue({
      costoUnitario: 319.99,
      empaque: 1,
      envio: 10,
      comisionPct: 0,
      descuentoEsperadoPct: 0,
      mermaPct: 0,
      margenObjetivoPct: 0.5,
    });

    const s = comp.sugerencia();
    expect(s).not.toBeNull();
    expect(s!.precio).toBeCloseTo(661.98, 2);
    expect(s!.margenPct).toBeCloseTo(0.5, 4);
    expect(s!.nivel).toBe('optimo');
  });

  it('vuelve a recalcular cuando cambia un costo despues del primer calculo', () => {
    const comp = crear();

    comp.form.patchValue({ costoUnitario: 100, empaque: 0, envio: 0, margenObjetivoPct: 0.5 });
    const primera = comp.sugerencia();
    expect(primera!.precio).toBeCloseTo(200, 2);

    comp.form.patchValue({ costoUnitario: 300 });
    const segunda = comp.sugerencia();
    expect(segunda!.precio).toBeCloseTo(600, 2);
  });

  it('devuelve null cuando el margen objetivo es inalcanzable con esos costos', () => {
    const comp = crear();

    // Comision 50% + margen objetivo 50% no dejan nada para cubrir el costo.
    comp.form.patchValue({
      costoUnitario: 200,
      empaque: 5,
      envio: 120,
      comisionPct: 0.5,
      margenObjetivoPct: 0.5,
    });

    expect(comp.sugerencia()).toBeNull();
  });
});
