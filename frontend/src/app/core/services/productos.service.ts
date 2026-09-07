import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import type { Producto } from '../models/producto.model';

@Injectable({ providedIn: 'root' })
export class ProductosService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/productos`;

  listar(filtros?: { estadoId?: string; categoriaId?: string; disponibleParaVenta?: boolean }) {
    return this.http.get<Producto[]>(this.baseUrl, { params: { ...filtros } });
  }

  obtener(id: string) {
    return this.http.get<Producto>(`${this.baseUrl}/${id}`);
  }

  crear(dto: Partial<Producto>) {
    return this.http.post<Producto>(this.baseUrl, dto);
  }

  actualizar(id: string, dto: Partial<Producto>) {
    return this.http.patch<Producto>(`${this.baseUrl}/${id}`, dto);
  }

  eliminar(id: string) {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}
