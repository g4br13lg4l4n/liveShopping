import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import type {
  EstadoProspecto,
  FilaImportacion,
  FuenteProspecto,
  GuardarProspectoPayload,
  Prospecto,
  ResultadoImportacion,
} from '../models/prospecto.model';

@Injectable({ providedIn: 'root' })
export class ProspectosService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/prospectos`;

  listar(filtros?: { estado?: EstadoProspecto; fuente?: FuenteProspecto }) {
    const params: Record<string, string> = {};
    if (filtros?.estado) params['estado'] = filtros.estado;
    if (filtros?.fuente) params['fuente'] = filtros.fuente;
    return this.http.get<Prospecto[]>(this.baseUrl, { params });
  }

  crear(dto: GuardarProspectoPayload) {
    return this.http.post<Prospecto>(this.baseUrl, dto);
  }

  actualizar(id: string, dto: Partial<GuardarProspectoPayload>) {
    return this.http.patch<Prospecto>(`${this.baseUrl}/${id}`, dto);
  }

  cambiarEstado(id: string, estado: EstadoProspecto, motivo?: string) {
    return this.http.patch<Prospecto>(`${this.baseUrl}/${id}/estado`, { estado, motivo });
  }

  comprar(id: string, dto: { sku: string; stockDisponible: number; categoriaId?: string; estadoId?: string; temporada?: string }) {
    return this.http.post<Prospecto>(`${this.baseUrl}/${id}/comprar`, dto);
  }

  importar(dto: {
    fuente: FuenteProspecto;
    fuenteDetalle?: string;
    fechaSenal?: string;
    filas: FilaImportacion[];
  }) {
    return this.http.post<ResultadoImportacion>(`${this.baseUrl}/importar`, dto);
  }

  eliminar(id: string) {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}
