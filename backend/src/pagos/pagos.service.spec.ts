import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PagosService } from './pagos.service.js';
import { EstadoPago } from './enums/estado-pago.enum.js';
import { MetodoPago } from './enums/metodo-pago.enum.js';
import type { Pedido } from '../pedidos/entities/pedido.entity.js';
import type { Pago } from './entities/pago.entity.js';
import { EstadoPedido } from '../pedidos/enums/estado-pedido.enum.js';

function pedidoConItems(overrides: Partial<Pedido> = {}): Pedido {
  return {
    id: 'pedido-1',
    estado: EstadoPedido.APARTADO,
    descuento: '0',
    costoEnvio: '0',
    items: [
      { precioUnitarioVendido: '100', cantidad: 2 } as Pedido['items'][number],
    ],
    ...overrides,
  } as Pedido;
}

describe('PagosService', () => {
  let pagosRepo: { find: ReturnType<typeof vi.fn>; findOne: ReturnType<typeof vi.fn>; create: ReturnType<typeof vi.fn>; save: ReturnType<typeof vi.fn> };
  let pedidosRepo: { findOne: ReturnType<typeof vi.fn>; save: ReturnType<typeof vi.fn> };
  let service: PagosService;

  beforeEach(() => {
    pagosRepo = {
      find: vi.fn(),
      findOne: vi.fn(),
      // create() en TypeORM solo arma el objeto en memoria, no persiste.
      create: vi.fn((dto: Partial<Pago>) => dto as Pago),
      save: vi.fn(async (pago: Pago) => pago),
    };
    pedidosRepo = {
      findOne: vi.fn(),
      save: vi.fn(async (pedido: Pedido) => pedido),
    };
    service = new PagosService(pagosRepo as never, pedidosRepo as never);
  });

  describe('resumen', () => {
    it('calcula el total del pedido (items - descuento + envio)', async () => {
      pedidosRepo.findOne.mockResolvedValue(
        pedidoConItems({ descuento: '10', costoEnvio: '5' }),
      );
      pagosRepo.find.mockResolvedValue([]);

      const resumen = await service.resumen('pedido-1');

      // 100*2 - 10 + 5 = 195
      expect(resumen.totalPedido).toBe(195);
      expect(resumen.estado).toBe(EstadoPago.PENDIENTE);
    });

    it('lanza NotFoundException si el pedido no existe', async () => {
      pedidosRepo.findOne.mockResolvedValue(null);
      await expect(service.resumen('no-existe')).rejects.toThrow(NotFoundException);
    });

    it('marca PARCIAL cuando hay pagos pero no cubren el total', async () => {
      pedidosRepo.findOne.mockResolvedValue(pedidoConItems());
      pagosRepo.find.mockResolvedValue([{ monto: '50', reembolsado: false }]);

      const resumen = await service.resumen('pedido-1');

      expect(resumen.totalPagado).toBe(50);
      expect(resumen.saldoPendiente).toBe(150);
      expect(resumen.estado).toBe(EstadoPago.PARCIAL);
    });

    it('marca PAGADO cuando los pagos cubren el total exacto', async () => {
      pedidosRepo.findOne.mockResolvedValue(pedidoConItems());
      pagosRepo.find.mockResolvedValue([{ monto: '200', reembolsado: false }]);

      const resumen = await service.resumen('pedido-1');

      expect(resumen.saldoPendiente).toBe(0);
      expect(resumen.estado).toBe(EstadoPago.PAGADO);
    });

    it('ignora pagos reembolsados al sumar el total pagado', async () => {
      pedidosRepo.findOne.mockResolvedValue(pedidoConItems());
      pagosRepo.find.mockResolvedValue([
        { monto: '200', reembolsado: false },
        { monto: '200', reembolsado: true },
      ]);

      const resumen = await service.resumen('pedido-1');

      expect(resumen.totalPagado).toBe(200);
      expect(resumen.estado).toBe(EstadoPago.PAGADO);
    });

    it('marca REEMBOLSADO cuando el unico pago se reembolso y no queda nada pagado', async () => {
      pedidosRepo.findOne.mockResolvedValue(pedidoConItems());
      pagosRepo.find.mockResolvedValue([{ monto: '200', reembolsado: true }]);

      const resumen = await service.resumen('pedido-1');

      expect(resumen.estado).toBe(EstadoPago.REEMBOLSADO);
    });

    it('marca PAGADO (no PENDIENTE) cuando el pedido no tiene nada que cobrar', async () => {
      // Total en 0 (ej. descuento igual al total, o cortesia): sin ningun
      // abono no deberia quedar "pendiente" para siempre, porque no hace
      // falta cobrar nada.
      pedidosRepo.findOne.mockResolvedValue(
        pedidoConItems({ items: [{ precioUnitarioVendido: '100', cantidad: 2 } as Pedido['items'][number]], descuento: '200' }),
      );
      pagosRepo.find.mockResolvedValue([]);

      const resumen = await service.resumen('pedido-1');

      expect(resumen.totalPedido).toBe(0);
      expect(resumen.estado).toBe(EstadoPago.PAGADO);
    });
  });

  describe('registrarPago', () => {
    const dto = { metodo: MetodoPago.EFECTIVO, monto: 150 };

    it('convierte el monto (number) a string antes de guardarlo (columna numeric)', async () => {
      pedidosRepo.findOne.mockResolvedValue(pedidoConItems());
      pagosRepo.find.mockResolvedValue([]);

      const pago = await service.registrarPago('pedido-1', dto);

      expect(pagosRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ monto: '150', pedidoId: 'pedido-1' }),
      );
      expect(typeof pago.monto).toBe('string');
    });

    it('rechaza registrar un pago si el pedido ya esta pagado por completo', async () => {
      pedidosRepo.findOne.mockResolvedValue(pedidoConItems());
      pagosRepo.find.mockResolvedValue([{ monto: '200', reembolsado: false }]);

      await expect(service.registrarPago('pedido-1', dto)).rejects.toThrow(BadRequestException);
      expect(pagosRepo.create).not.toHaveBeenCalled();
    });

    it('rechaza registrar un pago en un pedido cancelado', async () => {
      pedidosRepo.findOne.mockResolvedValue(pedidoConItems({ estado: EstadoPedido.CANCELADO }));

      await expect(service.registrarPago('pedido-1', dto)).rejects.toThrow(BadRequestException);
      expect(pagosRepo.create).not.toHaveBeenCalled();
    });

    it('avanza el pedido a PAGADO si el pago lo cubre por completo (desde apartado)', async () => {
      const pedido = pedidoConItems({ estado: EstadoPedido.APARTADO });
      pedidosRepo.findOne.mockResolvedValue(pedido);
      // Antes del pago no hay nada; el mock de find es el mismo tanto para
      // el resumen previo como el posterior, asi que se simula agregando
      // el pago de $150 (deja pendiente $50) mas el pago nuevo de $150 =>
      // en la practica el segundo resumen se calcula sobre pagosRepo.find,
      // que no cambia solo porque se llamo a pagosRepo.save; se fuerza el
      // segundo llamado a devolver ya el pago cubierto por completo.
      pagosRepo.find
        .mockResolvedValueOnce([]) // resumenActual: pendiente
        .mockResolvedValueOnce([{ monto: '200', reembolsado: false }]); // resumenActualizado: cubierto

      await service.registrarPago('pedido-1', dto);

      expect(pedido.estado).toBe(EstadoPedido.PAGADO);
      expect(pedidosRepo.save).toHaveBeenCalledWith(expect.objectContaining({ estado: EstadoPedido.PAGADO }));
    });

    it('no retrocede un pedido que ya iba mas alla de pagado (ej. empacado)', async () => {
      const pedido = pedidoConItems({ estado: EstadoPedido.EMPACADO });
      pedidosRepo.findOne.mockResolvedValue(pedido);
      pagosRepo.find
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ monto: '200', reembolsado: false }]);

      await service.registrarPago('pedido-1', dto);

      expect(pedido.estado).toBe(EstadoPedido.EMPACADO);
      expect(pedidosRepo.save).not.toHaveBeenCalled();
    });
  });

  describe('marcarReembolsado', () => {
    it('marca el pago como reembolsado y lo guarda', async () => {
      const pagoExistente = { id: 'pago-1', reembolsado: false } as Pago;
      pagosRepo.findOne.mockResolvedValue(pagoExistente);

      const resultado = await service.marcarReembolsado('pago-1');

      expect(resultado.reembolsado).toBe(true);
      expect(pagosRepo.save).toHaveBeenCalledWith(expect.objectContaining({ reembolsado: true }));
    });

    it('lanza NotFoundException si el pago no existe', async () => {
      pagosRepo.findOne.mockResolvedValue(null);
      await expect(service.marcarReembolsado('no-existe')).rejects.toThrow(NotFoundException);
    });
  });
});
