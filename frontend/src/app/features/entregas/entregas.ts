import { Component, ViewChild, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideMapPin, LucideTruck } from '@lucide/angular';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { PedidosService } from '../../core/services/pedidos.service';
import type { EstadoEntrega, Pedido, TipoEntrega } from '../../core/models/pedido.model';
import { estadoEntregaInfo, pedidosPendientesEntrega } from '../../core/services/pedidos-metrics.util';
import { Mapa, type PuntoMapa } from '../../shared/mapa/mapa';

const ETIQUETAS_ESTADO_ENTREGA: Record<EstadoEntrega, string> = {
  por_preparar: 'Por preparar',
  en_ruta: 'En ruta',
  entregado: 'Entregado',
  problema: 'Problema',
};

const ETIQUETAS_TIPO_ENTREGA: Record<TipoEntrega, string> = {
  entrega_local: 'Entrega local',
  paqueteria: 'Paqueteria',
  recoleccion: 'Recoleccion en punto',
};

@Component({
  selector: 'app-entregas',
  standalone: true,
  imports: [
    FormsModule,
    DatePipe,
    LucideMapPin,
    LucideTruck,
    MatCardModule,
    MatFormFieldModule,
    MatSelectModule,
    Mapa,
  ],
  templateUrl: './entregas.html',
  styleUrl: './entregas.scss',
})
export class Entregas {
  private readonly pedidosService = inject(PedidosService);

  @ViewChild(Mapa) private mapa?: Mapa;

  readonly pedidos = signal<Pedido[]>([]);
  readonly cargando = signal(true);
  readonly guardandoId = signal<string | null>(null);
  readonly filaActivaId = signal<string | null>(null);

  readonly ETIQUETAS_ESTADO_ENTREGA = ETIQUETAS_ESTADO_ENTREGA;
  readonly ETIQUETAS_TIPO_ENTREGA = ETIQUETAS_TIPO_ENTREGA;
  readonly estadosEntrega = Object.keys(ETIQUETAS_ESTADO_ENTREGA) as EstadoEntrega[];
  readonly estadoEntregaInfo = estadoEntregaInfo;

  readonly pendientes = computed(() => pedidosPendientesEntrega(this.pedidos()));

  /** Solo las entregas con coordenadas guardadas aparecen como pin (el
   * resto se sigue viendo en la lista, solo que sin mapa). */
  readonly puntos = computed<PuntoMapa[]>(() =>
    this.pendientes()
      .filter((p) => p.latEntrega != null && p.lngEntrega != null)
      .map((p) => ({
        id: p.id,
        lat: Number(p.latEntrega),
        lng: Number(p.lngEntrega),
        etiqueta: `#${p.numero} ${p.cliente?.nombre ?? ''}`.trim(),
        activo: p.id === this.filaActivaId(),
      })),
  );

  readonly agrupados = computed(() => {
    const grupos = new Map<string, Pedido[]>();
    for (const p of this.pendientes()) {
      const clave = p.fechaProgramada ?? 'sin-fecha';
      const lista = grupos.get(clave) ?? [];
      lista.push(p);
      grupos.set(clave, lista);
    }
    return [...grupos.entries()].sort(([a], [b]) => a.localeCompare(b));
  });

  constructor() {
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

  actualizarEstado(pedido: Pedido, estadoEntrega: string) {
    if (!estadoEntrega) return;
    this.guardandoId.set(pedido.id);
    this.pedidosService.actualizarEntrega(pedido.id, { estadoEntrega }).subscribe({
      next: (actualizado) => {
        this.pedidos.update((lista) => lista.map((p) => (p.id === actualizado.id ? actualizado : p)));
        this.guardandoId.set(null);
      },
      error: () => this.guardandoId.set(null),
    });
  }

  /** Fila de la lista -> centra y resalta su pin en el mapa. */
  seleccionarFila(pedido: Pedido) {
    if (pedido.latEntrega == null || pedido.lngEntrega == null) return;
    this.filaActivaId.set(pedido.id);
    this.mapa?.centrarEn(pedido.id);
  }

  /** Pin del mapa -> resalta la fila correspondiente en la lista. */
  onPuntoClic(id: string) {
    this.filaActivaId.set(id);
  }
}
