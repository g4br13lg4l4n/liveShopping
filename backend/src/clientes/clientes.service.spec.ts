import { describe, it, expect, vi } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { ClientesService } from './clientes.service.js';
import { EstadoPedido } from '../pedidos/enums/estado-pedido.enum.js';
import type { Cliente } from './entities/cliente.entity.js';
import type { Pedido } from '../pedidos/entities/pedido.entity.js';

function item(productoId: string, nombre: string, cantidad: number, precio: string) {
  return { productoId, producto: { nombre }, cantidad, precioUnitarioVendido: precio } as Pedido['items'][number];
}

function pedido(overrides: Partial<Pedido>): Pedido {
  return {
    id: 'pedido-x',
    estado: EstadoPedido.ENTREGADO,
    descuento: '0',
    costoEnvio: '0',
    items: [],
    creadoEn: new Date('2026-01-01'),
    ...overrides,
  } as Pedido;
}

function clienteConPedidos(pedidos: Pedido[]): Cliente {
  return { id: 'c1', nombre: 'Ana', pedidos } as Cliente;
}

describe('ClientesService', () => {
  describe('resumenHistorial', () => {
    it('excluye pedidos cancelados de todos los calculos financieros', async () => {
      const repo = {
        findOne: vi.fn().mockResolvedValue(
          clienteConPedidos([
            pedido({ items: [item('p1', 'A', 1, '100')] }), // valido: 100
            pedido({ estado: EstadoPedido.CANCELADO, items: [item('p1', 'A', 5, '100')] }), // no cuenta
          ]),
        ),
      };
      const service = new ClientesService(repo as never);

      const { resumen } = await service.resumenHistorial('c1');

      expect(resumen.pedidosTotales).toBe(2);
      expect(resumen.pedidosValidos).toBe(1);
      expect(resumen.totalGastado).toBe(100);
    });

    it('el total gastado resta el descuento y suma el costo de envio del pedido', async () => {
      const repo = {
        findOne: vi.fn().mockResolvedValue(
          clienteConPedidos([
            pedido({ items: [item('p1', 'A', 2, '50')], descuento: '10', costoEnvio: '15' }),
          ]),
        ),
      };
      const service = new ClientesService(repo as never);

      const { resumen } = await service.resumenHistorial('c1');

      // 2*50 - 10 + 15 = 105
      expect(resumen.totalGastado).toBe(105);
      expect(resumen.ticketPromedio).toBe(105);
    });

    it('el producto favorito es el de mayor cantidad acumulada entre pedidos validos', async () => {
      const repo = {
        findOne: vi.fn().mockResolvedValue(
          clienteConPedidos([
            pedido({ items: [item('p1', 'Foco navideno', 3, '20')] }),
            pedido({ items: [item('p1', 'Foco navideno', 2, '20'), item('p2', 'Adorno', 10, '5')] }),
          ]),
        ),
      };
      const service = new ClientesService(repo as never);

      const { resumen } = await service.resumenHistorial('c1');

      expect(resumen.productoFavorito).toEqual({
        productoId: 'p2',
        nombre: 'Adorno',
        cantidadTotal: 10,
      });
    });

    it('marca cliente frecuente a partir de 3 pedidos validos (no antes)', async () => {
      const dosValidos = {
        findOne: vi.fn().mockResolvedValue(
          clienteConPedidos([pedido({}), pedido({})]),
        ),
      };
      const conDosPedidos = await new ClientesService(dosValidos as never).resumenHistorial('c1');
      expect(conDosPedidos.resumen.clienteFrecuente).toBe(false);

      const tresValidos = {
        findOne: vi.fn().mockResolvedValue(
          clienteConPedidos([pedido({}), pedido({}), pedido({})]),
        ),
      };
      const conTresPedidos = await new ClientesService(tresValidos as never).resumenHistorial('c1');
      expect(conTresPedidos.resumen.clienteFrecuente).toBe(true);
    });

    it('la ultima compra es la fecha mas reciente entre los pedidos validos', async () => {
      const repo = {
        findOne: vi.fn().mockResolvedValue(
          clienteConPedidos([
            pedido({ creadoEn: new Date('2026-01-01') }),
            pedido({ creadoEn: new Date('2026-03-15') }),
            pedido({ estado: EstadoPedido.CANCELADO, creadoEn: new Date('2026-06-01') }),
          ]),
        ),
      };
      const service = new ClientesService(repo as never);

      const { resumen } = await service.resumenHistorial('c1');

      expect(resumen.ultimaCompra).toEqual(new Date('2026-03-15'));
    });

    it('sin pedidos validos: sin favorito, sin ultima compra, ticket promedio 0', async () => {
      const repo = {
        findOne: vi.fn().mockResolvedValue(clienteConPedidos([])),
      };
      const service = new ClientesService(repo as never);

      const { resumen } = await service.resumenHistorial('c1');

      expect(resumen.productoFavorito).toBeNull();
      expect(resumen.ultimaCompra).toBeNull();
      expect(resumen.ticketPromedio).toBe(0);
      expect(resumen.clienteFrecuente).toBe(false);
    });

    it('lanza NotFoundException si el cliente no existe', async () => {
      const repo = { findOne: vi.fn().mockResolvedValue(null) };
      const service = new ClientesService(repo as never);

      await expect(service.resumenHistorial('no-existe')).rejects.toThrow(NotFoundException);
    });
  });
});
