import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import type { Cliente, ResumenHistorialCliente } from '../models/cliente.model';
import type { Pedido } from '../models/pedido.model';

export interface HistorialCliente {
  cliente: Cliente & { pedidos: Pedido[] };
  resumen: ResumenHistorialCliente;
}

@Injectable({ providedIn: 'root' })
export class ClientesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/clientes`;

  listar() {
    return this.http.get<Cliente[]>(this.baseUrl);
  }

  /** Autocompletado: busca por nombre o telefono para no duplicar clientes. */
  buscar(texto: string) {
    return this.http.get<Cliente[]>(this.baseUrl, { params: { buscar: texto } });
  }

  obtener(id: string, incluirHistorial = false) {
    return this.http.get<Cliente>(`${this.baseUrl}/${id}`, {
      params: { incluirHistorial: String(incluirHistorial) },
    });
  }

  /** Resumen financiero y de comportamiento del cliente, mas su historial de pedidos. */
  historial(id: string) {
    return this.http.get<HistorialCliente>(`${this.baseUrl}/${id}/historial`);
  }

  crear(dto: Partial<Cliente>) {
    return this.http.post<Cliente>(this.baseUrl, dto);
  }

  actualizar(id: string, dto: Partial<Cliente>) {
    return this.http.patch<Cliente>(`${this.baseUrl}/${id}`, dto);
  }
}
