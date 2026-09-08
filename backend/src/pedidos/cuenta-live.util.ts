import { EstadoPedido } from './enums/estado-pedido.enum.js';
import { TipoEntrega } from './enums/tipo-entrega.enum.js';

/**
 * "Cuenta abierta" de un cliente durante un live: mientras la transmision
 * sigue, cada producto que pide el mismo cliente se acumula en un solo
 * pedido en vez de abrir uno nuevo cada vez. Asi Gabriel, que compro en
 * tres momentos distintos del live, termina con UNA entrega, UN saldo por
 * cobrar y UN costo de envio, en vez de tres de cada uno.
 *
 * Estados en los que la cuenta sigue admitiendo productos nuevos. Un
 * pedido ya pagado, empacado, enviado, entregado o cancelado NO se toca:
 * agregarle productos dejaria su estado mintiendo (ej. "pagado" con saldo
 * nuevo por cobrar, o "empacado" con algo que no va dentro de la caja).
 */
export const ESTADOS_CUENTA_ABIERTA = [EstadoPedido.APARTADO, EstadoPedido.CONFIRMADO];

/**
 * Campos del pedido (aparte de los items) que hay que reconciliar cuando
 * una venta nueva cae en una cuenta ya abierta. El canal queda fuera a
 * proposito: es donde se abrio la cuenta y no cambia porque el cliente
 * pida otra cosa mas adelante en el mismo live.
 */
export interface ValoresCuenta {
  descuento: number;
  costoEnvio: number;
  direccionId: string | null;
  direccionEntrega: string | null;
  zonaEntrega: string | null;
  latEntrega: string | null;
  lngEntrega: string | null;
  tipoEntrega: TipoEntrega | null;
  responsableEntrega: string | null;
  fechaProgramada: string | null;
  notas: string | null;
}

/**
 * Reglas de fusion al agregar una venta a una cuenta abierta:
 *  - descuento: se suma (es un monto sobre el pedido completo).
 *  - costoEnvio: NO se suma, es un solo viaje para toda la cuenta. Solo
 *    se reemplaza si la venta nueva trae un costo explicito (ej. el
 *    paquete crecio y mandarlo ahora cuesta mas).
 *  - direccion: se toma la entrante solo si la cuenta todavia no tenia
 *    ninguna. Si ya tenia, se respeta: el paquete se entrega en un solo
 *    lugar, y mover el destino a media cuenta debe ser una decision
 *    explicita desde Entregas, no un efecto secundario de registrar otro
 *    producto.
 *  - tipoEntrega / responsable / fecha programada: se completan solo si
 *    la cuenta los tenia vacios (misma logica que la direccion).
 *  - notas: se concatenan, para no perder lo que ya se habia anotado.
 */
export function fusionarCuentaAbierta(actual: ValoresCuenta, entrante: ValoresCuenta): ValoresCuenta {
  const cuentaSinDireccion = actual.direccionId === null && !actual.direccionEntrega;
  const direccion = cuentaSinDireccion ? entrante : actual;

  return {
    descuento: actual.descuento + entrante.descuento,
    costoEnvio: entrante.costoEnvio > 0 ? entrante.costoEnvio : actual.costoEnvio,
    direccionId: direccion.direccionId,
    direccionEntrega: direccion.direccionEntrega,
    zonaEntrega: direccion.zonaEntrega,
    latEntrega: direccion.latEntrega,
    lngEntrega: direccion.lngEntrega,
    tipoEntrega: actual.tipoEntrega ?? entrante.tipoEntrega,
    responsableEntrega: actual.responsableEntrega ?? entrante.responsableEntrega,
    fechaProgramada: actual.fechaProgramada ?? entrante.fechaProgramada,
    notas: [actual.notas, entrante.notas].filter(Boolean).join(' | ') || null,
  };
}
