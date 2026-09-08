import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import type {
  Proveedor,
  ActualizarProveedorPayload,
  CrearProveedorPayload,
} from '../models/proveedor.model';

@Injectable({ providedIn: 'root' })
export class ProveedoresService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/proveedores`;

  listar() {
    return this.http.get<Proveedor[]>(this.baseUrl);
  }

  obtener(id: string) {
    return this.http.get<Proveedor>(`${this.baseUrl}/${id}`);
  }

  crear(dto: CrearProveedorPayload) {
    return this.http.post<Proveedor>(this.baseUrl, dto);
  }

  actualizar(id: string, dto: ActualizarProveedorPayload) {
    return this.http.patch<Proveedor>(`${this.baseUrl}/${id}`, dto);
  }

  eliminar(id: string) {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}
