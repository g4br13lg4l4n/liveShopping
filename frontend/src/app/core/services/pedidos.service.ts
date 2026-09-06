import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import type {
  CreatePedidoPayload,
  EstadoPedido,
  Pedido,
} from '../models/pedido.model';

@Injectable({ providedIn: 'root' })
export class PedidosService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/pedidos`;

  listar(filtros?: { estado?: EstadoPedido; liveId?: string; clienteId?: string }) {
    return this.http.get<Pedido[]>(this.baseUrl, { params: { ...filtros } });
  }

  obtener(id: string) {
    return this.http.get<Pedido>(`${this.baseUrl}/${id}`);
  }

  crear(dto: CreatePedidoPayload) {
    return this.http.post<Pedido>(this.baseUrl, dto);
  }

  cambiarEstado(id: string, estado: EstadoPedido, motivo?: string) {
    return this.http.patch<Pedido>(`${this.baseUrl}/${id}/estado`, { estado, motivo });
  }

  actualizarEntrega(id: string, dto: Record<string, unknown>) {
    return this.http.patch<Pedido>(`${this.baseUrl}/${id}/entrega`, dto);
  }

  marcarProblema(id: string, problema: boolean, problemaDetalle?: string) {
    return this.http.patch<Pedido>(`${this.baseUrl}/${id}/problema`, { problema, problemaDetalle });
  }
}
