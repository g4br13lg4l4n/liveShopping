export type ColorEstadoProducto = 'good' | 'warn' | 'bad' | 'muted';

export interface EstadoProducto {
  id: string;
  nombre: string;
  color: ColorEstadoProducto;
  disponibleParaVenta: boolean;
  bloqueaVenta: boolean;
  esEstadoAgotado: boolean;
  predeterminado: boolean;
  activo: boolean;
  creadoEn: string;
}

export type CrearEstadoProductoPayload = Partial<
  Omit<EstadoProducto, 'id' | 'creadoEn'>
> & { nombre: string };

export type ActualizarEstadoProductoPayload = Partial<Omit<EstadoProducto, 'id' | 'creadoEn'>>;
