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
