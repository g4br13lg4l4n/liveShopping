import { describe, it, expect } from 'vitest';
import {
  ESTADOS_CUENTA_ABIERTA,
  fusionarCuentaAbierta,
  type ValoresCuenta,
} from './cuenta-live.util.js';
import { EstadoPedido } from './enums/estado-pedido.enum.js';
import { TipoEntrega } from './enums/tipo-entrega.enum.js';

function valores(overrides: Partial<ValoresCuenta> = {}): ValoresCuenta {
  return {
    descuento: 0,
    costoEnvio: 0,
    direccionId: null,
    direccionEntrega: null,
    zonaEntrega: null,
    latEntrega: null,
    lngEntrega: null,
    tipoEntrega: null,
    responsableEntrega: null,
    fechaProgramada: null,
    notas: null,
    ...overrides,
  };
}

describe('ESTADOS_CUENTA_ABIERTA', () => {
  it('solo admite productos nuevos en apartado y confirmado', () => {
    expect(ESTADOS_CUENTA_ABIERTA).toEqual([EstadoPedido.APARTADO, EstadoPedido.CONFIRMADO]);
  });

  it('nunca agrega productos a un pedido ya pagado, empacado, enviado, entregado o cancelado', () => {
    for (const estado of [
      EstadoPedido.PAGADO,
      EstadoPedido.EMPACADO,
      EstadoPedido.ENVIADO,
      EstadoPedido.ENTREGADO,
      EstadoPedido.CANCELADO,
    ]) {
      expect(ESTADOS_CUENTA_ABIERTA).not.toContain(estado);
    }
  });
});

describe('fusionarCuentaAbierta', () => {
  it('suma los descuentos de cada venta', () => {
    const r = fusionarCuentaAbierta(valores({ descuento: 20 }), valores({ descuento: 15 }));
    expect(r.descuento).toBe(35);
  });

  it('NO duplica el costo de envio cuando la venta nueva trae el mismo', () => {
    // Es un solo viaje: registrar tres productos con $50 de envio cada vez
    // no puede terminar cobrandole $150 al cliente.
    const r = fusionarCuentaAbierta(valores({ costoEnvio: 50 }), valores({ costoEnvio: 50 }));
    expect(r.costoEnvio).toBe(50);
  });

  it('conserva el envio de la cuenta si la venta nueva no trae ninguno', () => {
    const r = fusionarCuentaAbierta(valores({ costoEnvio: 50 }), valores({ costoEnvio: 0 }));
    expect(r.costoEnvio).toBe(50);
  });

  it('reemplaza el envio si la venta nueva trae uno explicito (el paquete crecio)', () => {
    const r = fusionarCuentaAbierta(valores({ costoEnvio: 50 }), valores({ costoEnvio: 80 }));
    expect(r.costoEnvio).toBe(80);
  });

  it('toma la direccion entrante si la cuenta todavia no tenia ninguna', () => {
    const r = fusionarCuentaAbierta(
      valores(),
      valores({ direccionId: 'dir-1', direccionEntrega: 'Calle 5', zonaEntrega: 'Centro' }),
    );
    expect(r.direccionId).toBe('dir-1');
    expect(r.direccionEntrega).toBe('Calle 5');
    expect(r.zonaEntrega).toBe('Centro');
  });

  it('respeta la direccion que ya tenia la cuenta (el paquete va a un solo lugar)', () => {
    const r = fusionarCuentaAbierta(
      valores({ direccionId: 'dir-1', direccionEntrega: 'Calle 5' }),
      valores({ direccionId: 'dir-2', direccionEntrega: 'Otra calle' }),
    );
    expect(r.direccionId).toBe('dir-1');
    expect(r.direccionEntrega).toBe('Calle 5');
  });

  it('respeta una direccion escrita a mano aunque no este ligada al historial', () => {
    const r = fusionarCuentaAbierta(
      valores({ direccionId: null, direccionEntrega: 'Calle escrita a mano' }),
      valores({ direccionId: 'dir-2', direccionEntrega: 'Otra calle' }),
    );
    expect(r.direccionEntrega).toBe('Calle escrita a mano');
    expect(r.direccionId).toBeNull();
  });

  it('completa tipo de entrega, responsable y fecha solo si estaban vacios', () => {
    const conDatos = fusionarCuentaAbierta(
      valores({
        tipoEntrega: TipoEntrega.LOCAL,
        responsableEntrega: 'Ana',
        fechaProgramada: '2026-09-10',
      }),
      valores({
        tipoEntrega: TipoEntrega.PAQUETERIA,
        responsableEntrega: 'Luis',
        fechaProgramada: '2026-09-20',
      }),
    );
    expect(conDatos.tipoEntrega).toBe(TipoEntrega.LOCAL);
    expect(conDatos.responsableEntrega).toBe('Ana');
    expect(conDatos.fechaProgramada).toBe('2026-09-10');

    const vacios = fusionarCuentaAbierta(
      valores(),
      valores({ tipoEntrega: TipoEntrega.PAQUETERIA, responsableEntrega: 'Luis' }),
    );
    expect(vacios.tipoEntrega).toBe(TipoEntrega.PAQUETERIA);
    expect(vacios.responsableEntrega).toBe('Luis');
  });

  it('concatena las notas sin perder las que ya estaban', () => {
    const r = fusionarCuentaAbierta(valores({ notas: 'Sin bolsa' }), valores({ notas: 'Llamar antes' }));
    expect(r.notas).toBe('Sin bolsa | Llamar antes');
  });

  it('deja las notas en null si ninguna de las dos ventas trajo alguna', () => {
    expect(fusionarCuentaAbierta(valores(), valores()).notas).toBeNull();
  });
});
