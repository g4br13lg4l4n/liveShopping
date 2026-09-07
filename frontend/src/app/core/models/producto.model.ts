import type { Categoria } from './categoria.model';
import type { EstadoProducto } from './estado-producto.model';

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
  proveedor: string | null;
  fotoUrl: string | null;
  estadoId: string;
  estado: EstadoProducto;
  creadoEn: string;
}

export type CreateProductoPayload = Omit<
  Producto,
  'id' | 'categoria' | 'estado' | 'precioSugerido' | 'creadoEn'
>;
