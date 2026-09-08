import type { CanalVenta, EstadoPedido, Pedido } from '../models/pedido.model';
import type { EstadoPago } from '../models/pago.model';

export const ETIQUETAS_ESTADO: Record<EstadoPedido, string> = {
  apartado: 'Apartado',
  confirmado: 'Confirmado',
  pagado: 'Pagado',
  empacado: 'Empacado',
  enviado: 'Enviado',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
};

export const ETIQUETAS_CANAL: Record<CanalVenta, string> = {
  live_tiktok: 'Live TikTok',
  facebook: 'Facebook Live',
  instagram: 'Instagram Live',
  whatsapp: 'WhatsApp',
  otro: 'Otro',
};

/** Espejo de TRANSICIONES_VALIDAS en el backend (enums/estado-pedido.enum.ts):
 * mantenerlas sincronizadas evita ofrecer en la UI un cambio que el
 * servidor va a rechazar. */
export const TRANSICIONES_VALIDAS: Record<EstadoPedido, EstadoPedido[]> = {
  apartado: ['confirmado', 'pagado', 'cancelado'],
  confirmado: ['pagado', 'cancelado'],
  pagado: ['empacado', 'cancelado'],
  empacado: ['enviado', 'cancelado'],
  enviado: ['entregado', 'cancelado'],
  entregado: [],
  cancelado: [],
};

export function badgeEstadoPedido(estado: EstadoPedido): 'good' | 'warn' | 'bad' | 'muted' {
  if (estado === 'cancelado') return 'muted';
  if (estado === 'entregado') return 'good';
  if (estado === 'apartado' || estado === 'confirmado') return 'warn';
  return 'good';
}

/**
 * Calculos derivados de la lista de pedidos, usados por Resumen, Pagos y
 * Entregas. Viven en un solo lugar (igual que pricing.util en el backend)
 * para que las tres pantallas calculen exactamente lo mismo.
 */

export type Rango = 'hoy' | 'semana' | 'mes' | 'todo';

// La cuenta de cobranza (cuanto debe el cliente, cuanto lleva pagado y en
// que estado va) la resuelve el backend en cobro.util.ts y viaja en
// pedido.resumen. Aqui SOLO se lee: cuando el frontend rehacia la cuenta
// por su lado se olvidaba del costo de envio y del descuento, y Pagos
// terminaba mostrando "$0.00 pendiente" en pedidos que si debian dinero.

/** Lo que el cliente lleva pagado (abonos reembolsados no cuentan). */
export function montoPagado(pedido: Pedido): number {
  return pedido.resumen?.totalPagado ?? 0;
}

/** Lo que al cliente le falta por pagar, envio y descuento incluidos. */
export function montoPendiente(pedido: Pedido): number {
  return pedido.resumen?.saldoPendiente ?? 0;
}

/** Lo que el cliente paga por el pedido: productos - descuento + envio. */
export function totalACobrar(pedido: Pedido): number {
  return pedido.resumen?.totalACobrar ?? 0;
}

const ETIQUETAS_ESTADO_PAGO: Record<EstadoPago, { texto: string; cls: 'good' | 'warn' | 'bad' | 'muted' }> = {
  pendiente: { texto: 'Pendiente', cls: 'bad' },
  parcial: { texto: 'Parcial', cls: 'warn' },
  pagado: { texto: 'Pagado', cls: 'good' },
  reembolsado: { texto: 'Reembolsado', cls: 'muted' },
};

export function estadoPagoInfo(pedido: Pedido): { texto: string; cls: 'good' | 'warn' | 'bad' | 'muted' } {
  return ETIQUETAS_ESTADO_PAGO[pedido.resumen?.estadoPago ?? 'pendiente'];
}

export function estadoEntregaInfo(pedido: Pedido): { texto: string; cls: 'good' | 'warn' | 'bad' | 'muted' } {
  if (pedido.estado === 'cancelado') return { texto: 'Cancelado', cls: 'muted' };
  if (pedido.problema) return { texto: 'Problema', cls: 'bad' };
  if (pedido.estadoEntrega === 'entregado') return { texto: 'Entregado', cls: 'good' };
  if (pedido.estadoEntrega === 'en_ruta') return { texto: 'En ruta', cls: 'warn' };
  return { texto: 'Por preparar', cls: 'muted' };
}

export function daysSince(iso: string | null | undefined): number {
  if (!iso) return 0;
  const d = new Date(iso);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return Math.floor((now.getTime() - d.getTime()) / 86400000);
}

function inRango(pedido: Pedido, rango: Rango): boolean {
  if (rango === 'todo') return true;
  const fecha = new Date(pedido.creadoEn);
  const now = new Date();
  if (rango === 'hoy') return fecha.toDateString() === now.toDateString();
  if (rango === 'semana') {
    const diff = (now.getTime() - fecha.getTime()) / 86400000;
    return diff >= 0 && diff < 7;
  }
  // mes
  return fecha.getFullYear() === now.getFullYear() && fecha.getMonth() === now.getMonth();
}

export function pedidosEnRango(pedidos: Pedido[], rango: Rango, incluirCancelados = false): Pedido[] {
  return pedidos.filter((p) => (incluirCancelados || p.estado !== 'cancelado') && inRango(p, rango));
}

export interface Kpis {
  totalVenta: number;
  totalGanancia: number;
  pendCobro: number;
  pendCobroN: number;
  pendEntregaN: number;
  problemasN: number;
  n: number;
}

export function computeKpis(pedidos: Pedido[], rango: Rango): Kpis {
  const vs = pedidosEnRango(pedidos, rango, false);
  let totalVenta = 0;
  let totalGanancia = 0;
  for (const p of vs) {
    totalVenta += p.resumen?.totalVendido ?? 0;
    totalGanancia += p.resumen?.gananciaNeta ?? 0;
  }

  const todos = pedidos.filter((p) => p.estado !== 'cancelado');
  let pendCobro = 0;
  let pendCobroN = 0;
  let pendEntregaN = 0;
  let problemasN = 0;
  for (const p of todos) {
    const mp = montoPendiente(p);
    if (mp > 0.005) {
      pendCobro += mp;
      pendCobroN++;
    }
    if (p.estado !== 'entregado') pendEntregaN++;
    if (p.problema) problemasN++;
  }

  return {
    totalVenta: Math.round(totalVenta * 100) / 100,
    totalGanancia: Math.round(totalGanancia * 100) / 100,
    pendCobro: Math.round(pendCobro * 100) / 100,
    pendCobroN,
    pendEntregaN,
    problemasN,
    n: vs.length,
  };
}

export interface PuntoSerie {
  iso: string;
  total: number;
  dia: number;
}

/**
 * Dia calendario LOCAL de una fecha, como "AAAA-MM-DD".
 *
 * No sirve toISOString().slice(0,10): ese da el dia en UTC. Como en Mexico
 * (UTC-6) una venta de las 21:57 se guarda como las 03:57 UTC del dia
 * siguiente, las ventas de la noche —o sea, casi todas las de un live— se
 * contaban en la barra del dia equivocado.
 */
export function claveDiaLocal(fecha: Date): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

export function last14DaysSeries(pedidos: Pedido[]): PuntoSerie[] {
  // Cada venta se agrupa por su dia local, igual que las barras, para que
  // los dos lados de la comparacion hablen del mismo dia.
  const totalPorDia = new Map<string, number>();
  for (const p of pedidos) {
    if (p.estado === 'cancelado' || !p.creadoEn) continue;
    const clave = claveDiaLocal(new Date(p.creadoEn));
    totalPorDia.set(clave, (totalPorDia.get(clave) ?? 0) + (p.resumen?.totalVendido ?? 0));
  }

  const dias: PuntoSerie[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const iso = claveDiaLocal(d);
    dias.push({
      iso,
      total: Math.round((totalPorDia.get(iso) ?? 0) * 100) / 100,
      dia: d.getDate(),
    });
  }
  return dias;
}

export interface RankingProducto {
  nombre: string;
  cantidad: number;
  ganancia: number;
}

export function topProductos(pedidos: Pedido[], rango: Rango, n: number): RankingProducto[] {
  const vs = pedidosEnRango(pedidos, rango, false);
  const mapa = new Map<string, RankingProducto>();
  for (const p of vs) {
    for (const item of p.items ?? []) {
      const nombre = item.producto?.nombre ?? 'Producto eliminado';
      const actual = mapa.get(nombre) ?? { nombre, cantidad: 0, ganancia: 0 };
      const precio = Number(item.precioUnitarioVendido);
      const costo = item.producto?.costoUnitario ? Number(item.producto.costoUnitario) : 0;
      actual.cantidad += item.cantidad;
      actual.ganancia += (precio - costo) * item.cantidad;
      mapa.set(nombre, actual);
    }
  }
  return [...mapa.values()].sort((a, b) => b.ganancia - a.ganancia).slice(0, n);
}

export interface RankingCliente {
  nombre: string;
  total: number;
}

export function topClientes(pedidos: Pedido[], rango: Rango, n: number): RankingCliente[] {
  const vs = pedidosEnRango(pedidos, rango, false);
  const mapa = new Map<string, number>();
  for (const p of vs) {
    const nombre = p.cliente?.nombre ?? 'Cliente';
    mapa.set(nombre, (mapa.get(nombre) ?? 0) + (p.resumen?.totalVendido ?? 0));
  }
  return [...mapa.entries()]
    .map(([nombre, total]) => ({ nombre, total: Math.round(total * 100) / 100 }))
    .sort((a, b) => b.total - a.total)
    .slice(0, n);
}

export function apartadosPendientes(pedidos: Pedido[], minDias = 3): Pedido[] {
  return pedidos
    .filter((p) => p.estado !== 'cancelado' && montoPendiente(p) > 0.005 && daysSince(p.creadoEn) >= minDias)
    .sort((a, b) => daysSince(b.creadoEn) - daysSince(a.creadoEn))
    .slice(0, 6);
}

export function pedidosConProblema(pedidos: Pedido[]): Pedido[] {
  return pedidos.filter((p) => p.problema && p.estado !== 'cancelado');
}

export function pedidosPendientesEntrega(pedidos: Pedido[]): Pedido[] {
  return pedidos
    .filter((p) => p.estado !== 'cancelado' && p.estadoEntrega !== 'entregado')
    .sort((a, b) => {
      const fa = a.fechaProgramada ?? '9999-99-99';
      const fb = b.fechaProgramada ?? '9999-99-99';
      return fa.localeCompare(fb);
    });
}
