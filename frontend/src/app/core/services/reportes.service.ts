import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import type { ProductoGanador, ReposicionSugerida, DesempenoPlataforma } from '../models/reporte.model';

export interface RangoFechas {
  desde?: string;
  hasta?: string;
}

@Injectable({ providedIn: 'root' })
export class ReportesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/reportes`;

  productosGanadores(filtros?: RangoFechas & { limite?: number }) {
    return this.http.get<ProductoGanador[]>(`${this.baseUrl}/productos-ganadores`, {
      params: this.limpiar(filtros),
    });
  }

  reposicionSugerida(filtros?: { diasHistorial?: number; diasCobertura?: number }) {
    return this.http.get<ReposicionSugerida[]>(`${this.baseUrl}/reposicion-sugerida`, {
      params: this.limpiar(filtros),
    });
  }

  desempenoPorPlataforma(filtros?: RangoFechas) {
    return this.http.get<DesempenoPlataforma[]>(`${this.baseUrl}/desempeno-por-plataforma`, {
      params: this.limpiar(filtros),
    });
  }

  /** HttpClient no acepta undefined en params: se filtran antes de enviar. */
  private limpiar<T extends object>(obj?: T): Record<string, string> {
    if (!obj) return {};
    const limpio: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (v !== undefined && v !== null && v !== '') limpio[k] = String(v);
    }
    return limpio;
  }
}
