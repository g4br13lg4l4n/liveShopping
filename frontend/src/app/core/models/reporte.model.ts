export interface ProductoGanador {
  productoId: string;
  sku: string;
  nombre: string;
  unidadesVendidas: number;
  ingresoTotal: number;
  costoTotal: number;
  gananciaTotal: number;
  margenPctPromedio: number;
  pedidosDistintos: number;
  clientesDistintos: number;
  livesDistintos: number;
  clasificacion: 'bajo_minimo' | 'aceptable' | 'optimo' | 'excelente';
  etiquetaClasificacion: string;
}

export interface ReposicionSugerida {
  productoId: string;
  sku: string;
  nombre: string;
  stockDisponible: number;
  unidadesVendidasPeriodo: number;
  ventaDiariaPromedio: number;
  unidadesSugeridas: number;
}

export interface DesempenoPlataforma {
  canal: string;
  pedidos: number;
  unidadesVendidas: number;
  ventasTotales: number;
  gananciaTotal: number;
  ticketPromedio: number;
  livesRealizados: number | null;
  conversionPedidosPorLive: number | null;
}
