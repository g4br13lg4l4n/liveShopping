import type { Producto } from './producto.model';
import type { Cliente } from './cliente.model';
import type { Pago } from './pago.model';

export type CanalVenta = 'live_tiktok' | 'facebook' | 'instagram' | 'whatsapp' | 'otro';
export type EstadoPedido =
  | 'apartado'
  | 'confirmado'
  | 'pagado'
  | 'empacado'
  | 'enviado'
  | 'entregado'
  | 'cancelado';
export type TipoEntrega = 'entrega_local' | 'paqueteria' | 'recoleccion';
export type EstadoEntrega = 'por_preparar' | 'en_ruta' | 'entregado' | 'problema';

export interface PedidoItem {
  id: string;
  productoId: string;
  producto?: Producto;
  cantidad: number;
  precioUnitarioVendido: string;
}

export interface ResumenFinancieroPedido {
  totalVendido: number;
  costoTotal: number;
  gananciaBruta: number;
  gananciaNeta: number;
}

export interface Pedido {
  id: string;
  numero: number;
  clienteId: string;
  cliente?: Cliente;
  liveId: string | null;
  canal: CanalVenta;
  /** Solo viene en la respuesta de crear: true = la venta se sumo a una
   * cuenta que el cliente ya tenia abierta en el live en curso. */
  consolidado?: boolean;
  items: PedidoItem[];
  descuento: string;
  estado: EstadoPedido;
  problema: boolean;
  problemaDetalle: string | null;
  tipoEntrega: TipoEntrega | null;
  /** Direccion del historial elegida para este pedido (null si solo se
   * escribio texto a mano, o si esa direccion se borro despues). */
  direccionId: string | null;
  direccionEntrega: string | null;
  zonaEntrega: string | null;
  latEntrega: string | null;
  lngEntrega: string | null;
  costoEnvio: string;
  responsableEntrega: string | null;
  fechaProgramada: string | null;
  estadoEntrega: EstadoEntrega;
  notas: string | null;
  creadoEn: string;
  resumen?: ResumenFinancieroPedido;
  pagos?: Pago[];
}

export interface CreatePedidoItemPayload {
  productoId: string;
  cantidad: number;
  precioUnitarioVendido: number;
}

export interface CreatePedidoPayload {
  clienteId?: string;
  cliente?: {
    nombre: string;
    telefono?: string;
    zona?: string;
    direccion?: string;
    lat?: number;
    lng?: number;
  };
  liveId?: string;
  canal: CanalVenta;
  items: CreatePedidoItemPayload[];
  descuento?: number;
  tipoEntrega?: TipoEntrega;
  /** Direccion guardada del cliente a la que se entrega (ver DireccionesService). */
  direccionId?: string;
  direccionEntrega?: string;
  zonaEntrega?: string;
  costoEnvio?: number;
  responsableEntrega?: string;
  fechaProgramada?: string;
  notas?: string;
}
