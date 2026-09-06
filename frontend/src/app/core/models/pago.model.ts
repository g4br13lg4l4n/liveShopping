export type MetodoPago = 'efectivo' | 'transferencia' | 'tarjeta' | 'link_pago';
export type EstadoPago = 'pendiente' | 'parcial' | 'pagado' | 'reembolsado';

export interface Pago {
  id: string;
  pedidoId: string;
  metodo: MetodoPago;
  monto: string;
  evidenciaUrl: string | null;
  fechaLimite: string | null;
  reembolsado: boolean;
  notas: string | null;
  creadoEn: string;
}

export interface ResumenPago {
  totalPedido: number;
  totalPagado: number;
  saldoPendiente: number;
  estado: EstadoPago;
}

export interface CreatePagoPayload {
  metodo: MetodoPago;
  monto: number;
  evidenciaUrl?: string;
  fechaLimite?: string;
  notas?: string;
}
