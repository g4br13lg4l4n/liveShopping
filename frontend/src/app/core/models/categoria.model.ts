export interface Categoria {
  id: string;
  nombre: string;
  categoriaPadreId: string | null;
  activa: boolean;
  creadoEn: string;
  /** Presente solo en el listado en árbol (categorías raíz). */
  subcategorias?: Categoria[];
}

export interface CrearCategoriaPayload {
  nombre: string;
  categoriaPadreId?: string;
  activa?: boolean;
}

export type ActualizarCategoriaPayload = Partial<{
  nombre: string;
  categoriaPadreId: string | null;
  activa: boolean;
}>;
