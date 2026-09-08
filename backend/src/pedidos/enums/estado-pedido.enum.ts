/**
 * Un solo campo de estado para todo el ciclo de vida del pedido (evita
 * tener "estado del pedido" y "estado de la entrega" como dos verdades
 * que se puedan desincronizar). Los problemas de entrega se marcan con
 * el flag booleano `problema`, no con un estado paralelo.
 */
export enum EstadoPedido {
  APARTADO = 'apartado',
  CONFIRMADO = 'confirmado',
  PAGADO = 'pagado',
  EMPACADO = 'empacado',
  ENVIADO = 'enviado',
  ENTREGADO = 'entregado',
  CANCELADO = 'cancelado',
}

/** Transiciones validas: evita saltos de estado sin sentido (ej. apartado -> entregado). */
export const TRANSICIONES_VALIDAS: Record<EstadoPedido, EstadoPedido[]> = {
  [EstadoPedido.APARTADO]: [EstadoPedido.CONFIRMADO, EstadoPedido.PAGADO, EstadoPedido.CANCELADO],
  [EstadoPedido.CONFIRMADO]: [EstadoPedido.PAGADO, EstadoPedido.CANCELADO],
  [EstadoPedido.PAGADO]: [EstadoPedido.EMPACADO, EstadoPedido.CANCELADO],
  [EstadoPedido.EMPACADO]: [EstadoPedido.ENVIADO, EstadoPedido.CANCELADO],
  [EstadoPedido.ENVIADO]: [EstadoPedido.ENTREGADO, EstadoPedido.CANCELADO],
  [EstadoPedido.ENTREGADO]: [],
  [EstadoPedido.CANCELADO]: [],
};
