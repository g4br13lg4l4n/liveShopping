import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import type { Categoria, ActualizarCategoriaPayload, CrearCategoriaPayload } from '../models/categoria.model';

@Injectable({ providedIn: 'root' })
export class CategoriasService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/categorias`;

  /** Categorías raíz con sus subcategorías anidadas (un solo nivel). */
  listarArbol() {
    return this.http.get<Categoria[]>(this.baseUrl);
  }

  obtener(id: string) {
    return this.http.get<Categoria>(`${this.baseUrl}/${id}`);
  }

  crear(dto: CrearCategoriaPayload) {
    return this.http.post<Categoria>(this.baseUrl, dto);
  }

  actualizar(id: string, dto: ActualizarCategoriaPayload) {
    return this.http.patch<Categoria>(`${this.baseUrl}/${id}`, dto);
  }

  eliminar(id: string) {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}
