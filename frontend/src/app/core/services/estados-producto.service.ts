import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import type {
  EstadoProducto,
  ActualizarEstadoProductoPayload,
  CrearEstadoProductoPayload,
} from '../models/estado-producto.model';

@Injectable({ providedIn: 'root' })
export class EstadosProductoService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/estados-producto`;

  listar() {
    return this.http.get<EstadoProducto[]>(this.baseUrl);
  }

  obtener(id: string) {
    return this.http.get<EstadoProducto>(`${this.baseUrl}/${id}`);
  }

  crear(dto: CrearEstadoProductoPayload) {
    return this.http.post<EstadoProducto>(this.baseUrl, dto);
  }

  actualizar(id: string, dto: ActualizarEstadoProductoPayload) {
    return this.http.patch<EstadoProducto>(`${this.baseUrl}/${id}`, dto);
  }

  eliminar(id: string) {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}
