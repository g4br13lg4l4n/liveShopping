import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import type { CreateLivePayload, Live } from '../models/live.model';

@Injectable({ providedIn: 'root' })
export class LivesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/lives`;

  listar() {
    return this.http.get<Live[]>(this.baseUrl);
  }

  obtener(id: string) {
    return this.http.get<Live>(`${this.baseUrl}/${id}`);
  }

  crear(dto: CreateLivePayload) {
    return this.http.post<Live>(this.baseUrl, dto);
  }

  actualizar(id: string, dto: Partial<CreateLivePayload> & { comentarios?: string; activo?: boolean }) {
    return this.http.patch<Live>(`${this.baseUrl}/${id}`, dto);
  }
}
