/**
 * Ciclo de vida simple del live: planeado (agendado, aun no empieza),
 * en_vivo (transmitiendo ahora mismo) y finalizado. Mientras un live
 * esta en_vivo, PedidosService le asigna automaticamente todo pedido
 * nuevo que se registre (ver PedidosService.crear).
 */
export enum EstadoLive {
  PLANEADO = 'planeado',
  EN_VIVO = 'en_vivo',
  FINALIZADO = 'finalizado',
}
