export interface Proveedor {
  id: string;
  nombre: string;
  notas: string | null;
  activo: boolean;
  creadoEn: string;
}

export type CrearProveedorPayload = { nombre: string; notas?: string | null; activo?: boolean };

export type ActualizarProveedorPayload = Partial<CrearProveedorPayload>;
