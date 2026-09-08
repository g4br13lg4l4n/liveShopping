export type PlataformaLive = 'tiktok' | 'facebook' | 'instagram' | 'otro';
export type EstadoLive = 'planeado' | 'en_vivo' | 'finalizado';

export interface KpisLive {
  pedidosGenerados: number;
  ventasTotales: number;
  gananciaTotal: number;
  productosMasPedidos: { productoId: string; nombre: string; cantidadTotal: number }[];
}

export interface Live {
  id: string;
  fecha: string;
  plataforma: PlataformaLive;
  comentarios: string | null;
  activo: boolean;
  estado: EstadoLive;
  iniciadoEn: string | null;
  finalizadoEn: string | null;
  creadoEn: string;
  kpis?: KpisLive;
}

export interface CreateLivePayload {
  fecha: string;
  plataforma: PlataformaLive;
  productosMostrados?: string[];
}
