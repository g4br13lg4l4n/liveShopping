import { EstadoPago } from '../pagos/enums/estado-pago.enum.js';

/**
 * UNICA fuente de verdad de "cuanto debe el cliente por este pedido".
 *
 * Antes esta cuenta existia dos veces: PagosService la calculaba como
 * items - descuento + envio, y el frontend la rehacia por su cuenta usando
 * solo la suma de los items. Con eso, un pedido con $10 de envio se veia
 * como "Pagado / $0.00 pendiente" en Pagos mientras el backend seguia
 * reclamando esos $10. Toda pantalla que hable de cobranza debe usar estos
 * numeros, no recalcularlos.
 *
 * Ojo con la diferencia entre dos totales que NO son lo mismo:
 *  - totalVendido (ver PedidosService.resumenFinanciero): lo que se vendio
 *    en productos. Es la cifra de VENTAS para los reportes.
 *  - totalACobrar (aqui): lo que el cliente tiene que pagar, ya con el
 *    descuento restado y el envio sumado. Es la cifra de COBRANZA.
 */

export interface ItemCobrable {
  precioUnitarioVendido: string | number;
  cantidad: number;
}

export interface PagoCobrable {
  monto: string | number;
  reembolsado: boolean;
}

export interface ResumenCobro {
  totalACobrar: number;
  totalPagado: number;
  saldoPendiente: number;
  estado: EstadoPago;
}

function redondear(valor: number): number {
  return Math.round(valor * 100) / 100;
}

/** Lo que el cliente tiene que pagar: productos - descuento + envio. */
export function calcularTotalACobrar(
  items: ItemCobrable[],
  descuento: string | number,
  costoEnvio: string | number,
): number {
  const totalItems = items.reduce(
    (acc, item) => acc + Number(item.precioUnitarioVendido) * item.cantidad,
    0,
  );
  return redondear(totalItems - Number(descuento) + Number(costoEnvio));
}

export function calcularResumenCobro(
  items: ItemCobrable[],
  descuento: string | number,
  costoEnvio: string | number,
  pagos: PagoCobrable[],
): ResumenCobro {
  const totalACobrar = calcularTotalACobrar(items, descuento, costoEnvio);

  const totalPagado = redondear(
    pagos.filter((p) => !p.reembolsado).reduce((acc, p) => acc + Number(p.monto), 0),
  );

  const huboReembolso = pagos.some((p) => p.reembolsado);
  const saldoPendiente = Math.max(0, redondear(totalACobrar - totalPagado));

  // El orden importa: se revisa primero si ya no queda nada por cobrar
  // antes de preguntar si hubo algun abono. Si no, un pedido con total $0
  // (nada que cobrar) quedaria en "pendiente" para siempre, porque nunca
  // va a tener un abono que registrar.
  let estado: EstadoPago;
  if (huboReembolso && totalPagado <= 0) estado = EstadoPago.REEMBOLSADO;
  else if (saldoPendiente <= 0) estado = EstadoPago.PAGADO;
  else if (totalPagado <= 0) estado = EstadoPago.PENDIENTE;
  else estado = EstadoPago.PARCIAL;

  return { totalACobrar, totalPagado, saldoPendiente, estado };
}
