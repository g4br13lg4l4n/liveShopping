import { claveDiaLocal, last14DaysSeries } from './pedidos-metrics.util';
import type { Pedido } from '../models/pedido.model';

/**
 * Una hora de HOY que caiga en un dia UTC distinto al local: de noche si
 * estamos al oeste de UTC (el timestamp se va al dia siguiente) y de
 * madrugada si estamos al este (se va al dia anterior).
 */
function horaQueCruzaElDiaUTC(): Date {
  const d = new Date();
  const desfaseMin = d.getTimezoneOffset(); // positivo al oeste de UTC
  if (desfaseMin > 0) d.setHours(23, 30, 0, 0);
  else if (desfaseMin < 0) d.setHours(0, 30, 0, 0);
  else d.setHours(12, 0, 0, 0);
  return d;
}

/** Pedido minimo para la serie del grafico. */
function pedidoEn(fecha: Date, total: number): Pedido {
  return {
    estado: 'confirmado',
    creadoEn: fecha.toISOString(),
    resumen: { totalVendido: total },
  } as unknown as Pedido;
}

describe('claveDiaLocal', () => {
  it('usa el dia local, no el dia UTC', () => {
    // Una venta de las 21:57 del 7 de septiembre pertenece al 7, aunque en
    // UTC-6 el timestamp guardado caiga ya en el dia 8.
    expect(claveDiaLocal(new Date(2026, 8, 7, 21, 57))).toBe('2026-09-07');
  });

  it('rellena mes y dia con cero a la izquierda', () => {
    expect(claveDiaLocal(new Date(2026, 0, 5, 8, 0))).toBe('2026-01-05');
  });
});

describe('last14DaysSeries', () => {
  it('devuelve 14 dias terminando en hoy', () => {
    const serie = last14DaysSeries([]);

    expect(serie).toHaveLength(14);
    expect(serie[13].iso).toBe(claveDiaLocal(new Date()));
  });

  it('cuenta la venta en su dia local aunque en UTC caiga en otro dia', () => {
    // Este es el caso que estaba mal: en Mexico (UTC-6) un live de la noche
    // se guarda con timestamp UTC del dia siguiente y la barra se corria.
    // Se elige la hora segun el desfase de donde corran las pruebas para
    // que el dia local y el dia UTC siempre sean distintos (si las pruebas
    // corren exactamente en UTC no hay desfase posible y el caso no se
    // puede reproducir).
    const serie = last14DaysSeries([pedidoEn(horaQueCruzaElDiaUTC(), 760.2)]);
    const hoy = serie[13];

    expect(hoy.iso).toBe(claveDiaLocal(new Date()));
    expect(hoy.total).toBe(760.2);
    // Y no se filtro a ningun otro dia de la serie.
    expect(serie.slice(0, 13).every((d) => d.total === 0)).toBe(true);
  });

  it('suma varias ventas del mismo dia', () => {
    const hoy = new Date();
    hoy.setHours(19, 0, 0, 0);
    const otra = new Date();
    otra.setHours(21, 30, 0, 0);

    const serie = last14DaysSeries([pedidoEn(hoy, 100), pedidoEn(otra, 250.5)]);

    expect(serie[13].total).toBe(350.5);
  });

  it('ignora los pedidos cancelados', () => {
    const hoy = new Date();
    hoy.setHours(20, 0, 0, 0);
    const cancelado = { ...pedidoEn(hoy, 500), estado: 'cancelado' } as Pedido;

    const serie = last14DaysSeries([cancelado]);

    expect(serie[13].total).toBe(0);
  });
});
