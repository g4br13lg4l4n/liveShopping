import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import type { CreatePagoPayload, Pago, ResumenPago } from '../models/pago.model';

@Injectable({ providedIn: 'root' })
export class PagosService {
  private readonly http = inject(HttpClient);

  private baseUrl(pedidoId: string) {
    return `${environment.apiUrl}/pedidos/${pedidoId}/pagos`;
  }

  listar(pedidoId: string) {
    return this.http.get<Pago[]>(this.baseUrl(pedidoId));
  }

  resumen(pedidoId: string) {
    return this.http.get<ResumenPago>(`${this.baseUrl(pedidoId)}/resumen`);
  }

  registrar(pedidoId: string, dto: CreatePagoPayload) {
    return this.http.post<Pago>(this.baseUrl(pedidoId), dto);
  }
}
