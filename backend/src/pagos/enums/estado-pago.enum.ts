/**
 * Estado de pago del PEDIDO (no de un pago individual). Se calcula
 * siempre en el momento a partir de la suma de los pagos registrados
 * contra el total del pedido: nunca se persiste, para que no pueda
 * quedar desincronizado del total real.
 */
export enum EstadoPago {
  PENDIENTE = 'pendiente',
  PARCIAL = 'parcial',
  PAGADO = 'pagado',
  REEMBOLSADO = 'reembolsado',
}
