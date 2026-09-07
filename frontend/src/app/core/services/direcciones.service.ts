import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import type { ActualizarDireccionPayload, CrearDireccionPayload, Direccion } from '../models/direccion.model';

/** Historial de direcciones de un cliente. Rutas anidadas: una direccion
 * siempre pertenece a un cliente (ver backend `direcciones` module). */
@Injectable({ providedIn: 'root' })
export class DireccionesService {
  private readonly http = inject(HttpClient);

  private baseUrl(clienteId: string) {
    return `${environment.apiUrl}/clientes/${clienteId}/direcciones`;
  }

  listar(clienteId: string) {
    return this.http.get<Direccion[]>(this.baseUrl(clienteId));
  }

  crear(clienteId: string, dto: CrearDireccionPayload) {
    return this.http.post<Direccion>(this.baseUrl(clienteId), dto);
  }

  actualizar(clienteId: string, id: string, dto: ActualizarDireccionPayload) {
    return this.http.patch<Direccion>(`${this.baseUrl(clienteId)}/${id}`, dto);
  }

  eliminar(clienteId: string, id: string) {
    return this.http.delete<void>(`${this.baseUrl(clienteId)}/${id}`);
  }
}
