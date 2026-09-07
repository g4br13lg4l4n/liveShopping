import type { Direccion } from './direccion.model';

export interface Cliente {
  id: string;
  nombre: string;
  telefono: string | null;
  notas: string | null;
  creadoEn: string;
  /** Historial de direcciones de entrega (ver modulo `direcciones`). */
  direcciones?: Direccion[];
}

export type CreateClientePayload = Omit<Cliente, 'id' | 'creadoEn' | 'direcciones'> & {
  // Atajo para sembrar la primera Direccion al crear (ver backend
  // CreateClienteDto): no son columnas de Cliente.
  zona?: string;
  direccion?: string;
  referenciasEntrega?: string;
  lat?: number;
  lng?: number;
};

export interface ProductoFavorito {
  productoId: string;
  nombre: string;
  cantidadTotal: number;
}

export interface ResumenHistorialCliente {
  totalGastado: number;
  pedidosTotales: number;
  pedidosValidos: number;
  ticketPromedio: number;
  productoFavorito: ProductoFavorito | null;
  ultimaCompra: string | null;
  clienteFrecuente: boolean;
}
