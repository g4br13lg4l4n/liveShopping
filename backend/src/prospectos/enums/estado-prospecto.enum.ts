/**
 * Etapa del prospecto ANTES de convertirse en un producto del catalogo.
 * Es el hueco que faltaba en el flujo: hasta ahora la decision de "que
 * compro" vivia en la cabeza y en pestañas del navegador, y se perdia.
 */
export enum EstadoProspecto {
  DETECTADO = 'detectado',
  EVALUANDO = 'evaluando',
  APROBADO = 'aprobado',
  COMPRADO = 'comprado',
  DESCARTADO = 'descartado',
}

/**
 * Transiciones validas. "Comprado" es final porque a partir de ahi el
 * producto ya vive en el catalogo con su propio ciclo. "Descartado" puede
 * retomarse: un producto que no dio margen en agosto puede darlo en
 * temporada navideña, o con otro proveedor.
 */
export const TRANSICIONES_PROSPECTO: Record<EstadoProspecto, EstadoProspecto[]> = {
  [EstadoProspecto.DETECTADO]: [
    EstadoProspecto.EVALUANDO,
    EstadoProspecto.APROBADO,
    EstadoProspecto.DESCARTADO,
  ],
  [EstadoProspecto.EVALUANDO]: [EstadoProspecto.APROBADO, EstadoProspecto.DESCARTADO],
  [EstadoProspecto.APROBADO]: [EstadoProspecto.COMPRADO, EstadoProspecto.DESCARTADO],
  [EstadoProspecto.COMPRADO]: [],
  [EstadoProspecto.DESCARTADO]: [EstadoProspecto.EVALUANDO],
};
