import { describe, it, expect } from 'vitest';
import { calcularTotalACobrar, calcularResumenCobro } from './cobro.util.js';
import { EstadoPago } from '../pagos/enums/estado-pago.enum.js';

const items = [{ precioUnitarioVendido: '380.10', cantidad: 2 }]; // 760.20

describe('calcularTotalACobrar', () => {
  it('suma el costo de envio a lo que debe el cliente', () => {
    // El bug original: el frontend cobraba solo los productos, asi que un
    // pedido de $760.20 + $10 de envio se veia como pagado al recibir
    // $760.20, mientras el backend seguia reclamando los $10.
    expect(calcularTotalACobrar(items, 0, 10)).toBe(770.2);
  });

  it('resta el descuento', () => {
    expect(calcularTotalACobrar(items, 60.2, 0)).toBe(700);
  });

  it('aplica descuento y envio juntos', () => {
    expect(calcularTotalACobrar(items, 60.2, 10)).toBe(710);
  });

  it('devuelve 0 si no hay items', () => {
    expect(calcularTotalACobrar([], 0, 0)).toBe(0);
  });
});

describe('calcularResumenCobro', () => {
  it('deja saldo pendiente por el envio no cubierto', () => {
    const r = calcularResumenCobro(items, 0, 10, [{ monto: '760.20', reembolsado: false }]);

    expect(r.totalACobrar).toBe(770.2);
    expect(r.totalPagado).toBe(760.2);
    expect(r.saldoPendiente).toBe(10);
    expect(r.estado).toBe(EstadoPago.PARCIAL);
  });

  it('marca PAGADO cuando el abono cubre productos mas envio', () => {
    const r = calcularResumenCobro(items, 0, 10, [{ monto: '770.20', reembolsado: false }]);

    expect(r.saldoPendiente).toBe(0);
    expect(r.estado).toBe(EstadoPago.PAGADO);
  });

  it('marca PENDIENTE cuando no hay ningun abono', () => {
    const r = calcularResumenCobro(items, 0, 10, []);

    expect(r.totalPagado).toBe(0);
    expect(r.saldoPendiente).toBe(770.2);
    expect(r.estado).toBe(EstadoPago.PENDIENTE);
  });

  it('ignora los abonos reembolsados al sumar lo pagado', () => {
    const r = calcularResumenCobro(items, 0, 0, [
      { monto: '760.20', reembolsado: false },
      { monto: '100', reembolsado: true },
    ]);

    expect(r.totalPagado).toBe(760.2);
    expect(r.estado).toBe(EstadoPago.PAGADO);
  });

  it('marca REEMBOLSADO cuando el unico abono se reembolso', () => {
    const r = calcularResumenCobro(items, 0, 0, [{ monto: '760.20', reembolsado: true }]);

    expect(r.estado).toBe(EstadoPago.REEMBOLSADO);
  });

  it('marca PAGADO cuando no hay nada que cobrar (total en 0)', () => {
    const r = calcularResumenCobro(items, 760.2, 0, []);

    expect(r.totalACobrar).toBe(0);
    expect(r.estado).toBe(EstadoPago.PAGADO);
  });

  it('nunca devuelve saldo negativo si el cliente pago de mas', () => {
    const r = calcularResumenCobro(items, 0, 0, [{ monto: '800', reembolsado: false }]);

    expect(r.saldoPendiente).toBe(0);
    expect(r.estado).toBe(EstadoPago.PAGADO);
  });
});
