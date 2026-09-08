/** De donde salio la señal de que este producto se vende. Guardarlo es lo
 * que despues permite saber en que fuente conviene confiar, cruzandolo
 * con las ventas reales. */
export enum FuenteProspecto {
  MERCHANT_CENTER = 'merchant_center',
  MERCADO_LIBRE = 'mercado_libre',
  AMAZON = 'amazon',
  TIKTOK = 'tiktok',
  TEMU = 'temu',
  OTRO = 'otro',
}
