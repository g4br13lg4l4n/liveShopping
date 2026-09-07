export interface Direccion {
  id: string;
  clienteId: string;
  etiqueta: string;
  direccion: string;
  zona: string | null;
  referenciasEntrega: string | null;
  lat: string | null;
  lng: string | null;
  predeterminada: boolean;
  activa: boolean;
  creadoEn: string;
}

export interface CrearDireccionPayload {
  etiqueta?: string;
  direccion: string;
  zona?: string;
  referenciasEntrega?: string;
  lat?: number;
  lng?: number;
  predeterminada?: boolean;
  activa?: boolean;
}

export type ActualizarDireccionPayload = Partial<CrearDireccionPayload>;
