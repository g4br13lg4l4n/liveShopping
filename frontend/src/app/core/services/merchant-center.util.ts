import type { FilaImportacion } from '../models/prospecto.model';

/**
 * Parser del reporte "Productos y marcas que compran los clientes en
 * Google" que exporta Merchant Center.
 *
 * Peculiaridades del archivo real (no es un CSV normal):
 *  - viene en UTF-16 con BOM, no en UTF-8;
 *  - los campos van separados por TABULADOR, no por coma;
 *  - trae dos lineas de metadatos antes del encabezado ("Nombre:" y
 *    "Filtros:"), y esa segunda linea es la que dice pais, categoria y
 *    periodo, asi que se aprovecha como contexto de la señal;
 *  - NO incluye el cambio de posicion (el "+657" que si enseña la web),
 *    por eso el sistema lo calcula comparando importaciones sucesivas.
 */

export interface ReporteMerchantCenter {
  /** Ej. "MX · Casa y jardín · W20260817". */
  fuenteDetalle: string | null;
  filas: FilaImportacion[];
  /** Filas que se ignoraron por venir sin titulo. */
  descartadas: number;
}

/** Quita acentos y mayusculas para comparar encabezados sin sufrir por la
 * tilde de "Título" o "Clasificación". */
function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function aNumero(valor: string | undefined): number | undefined {
  if (!valor) return undefined;
  const limpio = valor.replace(/[^0-9.,-]/g, '').replace(/,/g, '');
  if (!limpio) return undefined;
  const n = Number(limpio);
  return Number.isFinite(n) ? n : undefined;
}

/** "Filtros: País = MX;Categoría = Casa y jardín;Periodo = W20260817"
 * -> "MX · Casa y jardín · W20260817" */
function extraerFiltros(linea: string): string | null {
  const sinPrefijo = linea.replace(/^\s*Filtros:\s*/i, '');
  if (sinPrefijo === linea) return null;
  const partes = sinPrefijo
    .split(';')
    .map((p) => p.split('=').slice(1).join('=').trim())
    .filter(Boolean);
  return partes.length > 0 ? partes.join(' · ') : null;
}

export function parsearReporteMerchantCenter(contenido: string): ReporteMerchantCenter {
  // El BOM sobrevive a algunas rutas de decodificacion; si queda, estorba
  // al comparar el primer encabezado.
  const texto = contenido.replace(/^\ufeff/, '');
  const lineas = texto.split(/\r?\n/).filter((l) => l.trim().length > 0);

  let fuenteDetalle: string | null = null;
  let indiceEncabezado = 0;
  for (let i = 0; i < Math.min(lineas.length, 5); i++) {
    const filtros = extraerFiltros(lineas[i]);
    if (filtros) fuenteDetalle = filtros;
    // El encabezado real es la primera linea con tabuladores.
    if (lineas[i].includes('\t')) {
      indiceEncabezado = i;
      break;
    }
  }

  const encabezado = lineas[indiceEncabezado].split('\t').map(normalizar);
  const col = (...nombres: string[]) => {
    for (const nombre of nombres) {
      const i = encabezado.indexOf(normalizar(nombre));
      if (i !== -1) return i;
    }
    return -1;
  };

  const iRank = col('Clasificación de popularidad', 'popularity rank');
  const iTitulo = col('Título', 'title');
  const iMarca = col('Marca', 'brand');
  const iDisp = col('Disponibilidad', 'availability');
  const iMin = col('Intervalo de precios mínimo', 'price range min');
  const iMax = col('Intervalo de precios máximo', 'price range max');
  const iGtin = col('GTINs', 'gtin');

  const filas: FilaImportacion[] = [];
  let descartadas = 0;

  for (const linea of lineas.slice(indiceEncabezado + 1)) {
    const campos = linea.split('\t');
    const nombre = (iTitulo >= 0 ? campos[iTitulo] : campos[1])?.trim();
    if (!nombre) {
      descartadas++;
      continue;
    }
    filas.push({
      nombre: nombre.slice(0, 300),
      marca: iMarca >= 0 ? campos[iMarca]?.trim() || undefined : undefined,
      // El reporte puede traer varios GTIN separados por espacio; basta el
      // primero para buscar el producto exacto en Amazon o Mercado Libre.
      gtin: iGtin >= 0 ? campos[iGtin]?.trim().split(/\s+/)[0] || undefined : undefined,
      disponibilidad: iDisp >= 0 ? campos[iDisp]?.trim() || undefined : undefined,
      rankingPopularidad: iRank >= 0 ? aNumero(campos[iRank]) : undefined,
      precioMercadoMin: iMin >= 0 ? aNumero(campos[iMin]) : undefined,
      precioMercadoMax: iMax >= 0 ? aNumero(campos[iMax]) : undefined,
    });
  }

  return { fuenteDetalle, filas, descartadas };
}

/** Decodifica el archivo respetando el UTF-16 con el que exporta Google, y
 * cayendo a UTF-8 si el archivo viniera en otro formato. */
export async function leerArchivoReporte(archivo: File): Promise<string> {
  const buffer = await archivo.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const esUtf16LE = bytes[0] === 0xff && bytes[1] === 0xfe;
  const esUtf16BE = bytes[0] === 0xfe && bytes[1] === 0xff;
  const codificacion = esUtf16LE ? 'utf-16le' : esUtf16BE ? 'utf-16be' : 'utf-8';
  return new TextDecoder(codificacion).decode(buffer);
}
