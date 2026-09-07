export interface Cliente {
  id: string;
  nombre: string;
  telefono: string | null;
  zona: string | null;
  direccion: string | null;
  referenciasEntrega: string | null;
  notas: string | null;
  creadoEn: string;
}

export type CreateClientePayload = Omit<Cliente, 'id' | 'creadoEn'>;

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
