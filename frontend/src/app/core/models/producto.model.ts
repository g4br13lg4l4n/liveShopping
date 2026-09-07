import type { Categoria } from './categoria.model';

export type EstadoProducto = 'prueba' | 'activo' | 'agotado' | 'descartado';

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
  estado: EstadoProducto;
  creadoEn: string;
}

export type CreateProductoPayload = Omit<
  Producto,
  'id' | 'categoria' | 'precioSugerido' | 'creadoEn'
>;
