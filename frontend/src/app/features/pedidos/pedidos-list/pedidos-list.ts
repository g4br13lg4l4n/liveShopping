import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';

import {
  LucideSearch,
  LucideTriangleAlert,
  LucideCirclePlus,
  LucideX,
} from '@lucide/angular';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { PedidosService } from '../../../core/services/pedidos.service';
import { PedidosRegistro } from '../pedidos-registro/pedidos-registro';
import type { EstadoPedido, Pedido } from '../../../core/models/pedido.model';
import {
  ETIQUETAS_CANAL,
  ETIQUETAS_ESTADO,
  TRANSICIONES_VALIDAS,
  badgeEstadoPedido,
  estadoPagoInfo,
  montoPendiente,
} from '../../../core/services/pedidos-metrics.util';

@Component({
  selector: 'app-pedidos-list',
  standalone: true,
  imports: [
    FormsModule,
    CurrencyPipe,
    DatePipe,
    LucideSearch,
    LucideTriangleAlert,
    LucideCirclePlus,
    LucideX,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    PedidosRegistro,
  ],
  templateUrl: './pedidos-list.html',
  styleUrl: './pedidos-list.scss',
})
export class PedidosList {
  private readonly pedidosService = inject(PedidosService);

  readonly pedidos = signal<Pedido[]>([]);
  readonly cargando = signal(true);
  readonly mostrarForm = signal(false);
  readonly filtroTexto = signal('');
  readonly filtroEstado = signal<EstadoPedido | ''>('');
  readonly cambiandoId = signal<string | null>(null);

  readonly ETIQUETAS_ESTADO = ETIQUETAS_ESTADO;
  readonly ETIQUETAS_CANAL = ETIQUETAS_CANAL;
  readonly badgeEstadoPedido = badgeEstadoPedido;
  readonly estadoPagoInfo = estadoPagoInfo;
  readonly montoPendiente = montoPendiente;
  readonly estados = Object.keys(ETIQUETAS_ESTADO) as EstadoPedido[];

  readonly filtrados = computed(() => {
    const texto = this.filtroTexto().trim().toLowerCase();
    const estado = this.filtroEstado();
    return this.pedidos().filter((p) => {
      if (estado && p.estado !== estado) return false;
      if (!texto) return true;
      return (
        p.cliente?.nombre?.toLowerCase().includes(texto) ||
        String(p.numero).includes(texto) ||
        (p.zonaEntrega ?? '').toLowerCase().includes(texto)
      );
    });
  });

  constructor() {
    this.cargar();
  }

  toggleForm() {
    this.mostrarForm.update((v) => !v);
  }

  onPedidoCreado() {
    // El formulario se deja abierto: durante un live se registran varios
    // pedidos seguidos. Solo se refresca la lista para reflejar el nuevo.
    this.cargar();
  }

  cargar() {
    this.cargando.set(true);
    this.pedidosService.listar().subscribe({
      next: (pedidos) => {
        this.pedidos.set(pedidos);
        this.cargando.set(false);
      },
      error: () => this.cargando.set(false),
    });
  }

  siguientesEstados(pedido: Pedido): EstadoPedido[] {
    return TRANSICIONES_VALIDAS[pedido.estado];
  }

  cambiarEstado(pedido: Pedido, nuevoEstado: string) {
    if (!nuevoEstado) return;
    this.cambiandoId.set(pedido.id);
    this.pedidosService.cambiarEstado(pedido.id, nuevoEstado as EstadoPedido).subscribe({
      next: (actualizado) => {
        this.pedidos.update((lista) => lista.map((p) => (p.id === actualizado.id ? actualizado : p)));
        this.cambiandoId.set(null);
      },
      error: () => this.cambiandoId.set(null),
    });
  }

  alternarProblema(pedido: Pedido) {
    const nuevoValor = !pedido.problema;
    const detalle = nuevoValor ? (prompt('Describe brevemente el problema:') ?? '') : undefined;
    this.pedidosService.marcarProblema(pedido.id, nuevoValor, detalle || undefined).subscribe((actualizado) => {
      this.pedidos.update((lista) => lista.map((p) => (p.id === actualizado.id ? actualizado : p)));
    });
  }
}
