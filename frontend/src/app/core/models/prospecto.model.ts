import type { Proveedor } from './proveedor.model';
import type { Producto } from './producto.model';

export type EstadoProspecto = 'detectado' | 'evaluando' | 'aprobado' | 'comprado' | 'descartado';

export type FuenteProspecto =
  | 'merchant_center'
  | 'mercado_libre'
  | 'amazon'
  | 'tiktok'
  | 'temu'
  | 'otro';

export type NivelMargen = 'bajo_minimo' | 'aceptable' | 'optimo' | 'excelente';

/** Evaluacion financiera calculada por el backend (nunca guardada). */
export interface EvaluacionProspecto {
  costoUnitario: number | null;
  margenEnMercado: number | null;
  margenPctEnMercado: number | null;
  nivel: NivelMargen | null;
  etiquetaNivel: string | null;
  precioSugerido: number | null;
  alcanzaMargenObjetivo: boolean | null;
  diferenciaVsMercado: number | null;
  inversionPaquete: number | null;
}

export interface Prospecto {
  id: string;
  nombre: string;
  marca: string | null;
  gtin: string | null;
  fotoUrl: string | null;
  notas: string | null;
  fuente: FuenteProspecto;
  fuenteDetalle: string | null;
  disponibilidad: string | null;
  rankingPopularidad: number | null;
  rankingAnterior: number | null;
  cambioRanking: number | null;
  fechaSenal: string | null;
  precioMercadoMin: string | null;
  precioMercadoMax: string | null;
  precioMercado: string | null;
  proveedorId: string | null;
  proveedor: Proveedor | null;
  urlCompra: string | null;
  precioPaquete: string | null;
  piezasPaquete: number;
  empaque: string;
  envio: string;
  comisionPct: string;
  mermaPct: string;
  margenObjetivoPct: string;
  estado: EstadoProspecto;
  motivoDecision: string | null;
  productoId: string | null;
  producto: Producto | null;
  creadoEn: string;
  evaluacion?: EvaluacionProspecto;
}

export interface GuardarProspectoPayload {
  nombre: string;
  marca?: string;
  gtin?: string;
  notas?: string;
  fuente?: FuenteProspecto;
  fuenteDetalle?: string;
  rankingPopularidad?: number;
  cambioRanking?: number;
  precioMercado?: number;
  proveedorId?: string;
  urlCompra?: string;
  precioPaquete?: number;
  piezasPaquete?: number;
  empaque?: number;
  envio?: number;
  comisionPct?: number;
  mermaPct?: number;
  margenObjetivoPct?: number;
}

/** Una fila del reporte externo, ya parseada en el navegador. */
export interface FilaImportacion {
  nombre: string;
  marca?: string;
  gtin?: string;
  disponibilidad?: string;
  rankingPopularidad?: number;
  precioMercadoMin?: number;
  precioMercadoMax?: number;
}

export interface ResultadoImportacion {
  creados: number;
  actualizados: number;
  omitidos: number;
}

export const ETIQUETAS_ESTADO_PROSPECTO: Record<EstadoProspecto, string> = {
  detectado: 'Detectado',
  evaluando: 'Evaluando',
  aprobado: 'Aprobado',
  comprado: 'Comprado',
  descartado: 'Descartado',
};

export const ETIQUETAS_FUENTE: Record<FuenteProspecto, string> = {
  merchant_center: 'Google Merchant Center',
  mercado_libre: 'Mercado Libre',
  amazon: 'Amazon',
  tiktok: 'TikTok',
  temu: 'Temu',
  otro: 'Otro',
};

/** Espejo de TRANSICIONES_PROSPECTO en el backend. "Comprado" no aparece
 * porque solo se llega ahi con la accion de comprar, que ademas da de
 * alta el producto. */
export const TRANSICIONES_PROSPECTO: Record<EstadoProspecto, EstadoProspecto[]> = {
  detectado: ['evaluando', 'aprobado', 'descartado'],
  evaluando: ['aprobado', 'descartado'],
  aprobado: ['descartado'],
  comprado: [],
  descartado: ['evaluando'],
};
