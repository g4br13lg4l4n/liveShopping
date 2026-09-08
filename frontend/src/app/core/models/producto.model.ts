import type { Categoria } from './categoria.model';
import type { EstadoProducto } from './estado-producto.model';
import type { Proveedor } from './proveedor.model';

export interface Producto {
  id: string;
  sku: string;
  nombre: string;
  categoriaId: string | null;
  categoria: Categoria | null;
  temporada: string | null;
  costoUnitario: string;
  empaque: string;
  envio: string;
  comisionPct: string;
  descuentoEsperadoPct: string;
  mermaPct: string;
  margenObjetivoPct: string;
  precioSugerido: string | null;
  stockDisponible: number;
  proveedorId: string | null;
  proveedor: Proveedor | null;
  fotoUrl: string | null;
  estadoId: string;
  estado: EstadoProducto;
  creadoEn: string;
}

export type CreateProductoPayload = Omit<
  Producto,
  'id' | 'categoria' | 'estado' | 'proveedor' | 'precioSugerido' | 'creadoEn'
>;
