import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import {
  LucideCircleDollarSign,
  LucideTrendingUp,
  LucideWallet,
  LucideTruck,
  LucideTriangleAlert,
  LucideThumbsUp,
  LucidePackage,
} from '@lucide/angular';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { PedidosService } from '../../core/services/pedidos.service';
import type { Pedido } from '../../core/models/pedido.model';
import {
  type Rango,
  apartadosPendientes,
  computeKpis,
  daysSince,
  last14DaysSeries,
  montoPendiente,
  pedidosConProblema,
  topClientes,
  topProductos,
} from '../../core/services/pedidos-metrics.util';

@Component({
  selector: 'app-resumen',
  standalone: true,
  imports: [
    CurrencyPipe,
    DecimalPipe,
    RouterLink,
    LucideCircleDollarSign,
    LucideTrendingUp,
    LucideWallet,
    LucideTruck,
    LucideTriangleAlert,
    LucideThumbsUp,
    LucidePackage,
    MatCardModule,
    MatButtonModule,
    MatButtonToggleModule,
  ],
  templateUrl: './resumen.html',
  styleUrl: './resumen.scss',
})
export class Resumen {
  private readonly pedidosService = inject(PedidosService);

  readonly pedidos = signal<Pedido[]>([]);
  readonly cargando = signal(true);
  readonly rango = signal<Rango>('mes');

  readonly rangos: { valor: Rango; etiqueta: string }[] = [
    { valor: 'hoy', etiqueta: 'Hoy' },
    { valor: 'semana', etiqueta: 'Semana' },
    { valor: 'mes', etiqueta: 'Mes' },
    { valor: 'todo', etiqueta: 'Todo' },
  ];

  readonly kpis = computed(() => computeKpis(this.pedidos(), this.rango()));
  readonly serie = computed(() => last14DaysSeries(this.pedidos()));
  readonly maxSerie = computed(() => Math.max(1, ...this.serie().map((s) => s.total)));
  readonly prods = computed(() => topProductos(this.pedidos(), this.rango(), 5));
  readonly maxProdGanancia = computed(() => Math.max(1, ...this.prods().map((p) => p.ganancia)));
  readonly clis = computed(() => topClientes(this.pedidos(), this.rango(), 5));
  readonly maxCliTotal = computed(() => Math.max(1, ...this.clis().map((c) => c.total)));

  readonly apartados = computed(() => apartadosPendientes(this.pedidos()));
  readonly problemas = computed(() => pedidosConProblema(this.pedidos()));
  readonly sinAvisos = computed(() => this.apartados().length === 0 && this.problemas().length === 0);

  readonly daysSince = daysSince;
  readonly montoPendiente = montoPendiente;

  readonly barW = 22;
  readonly gap = 8;
  readonly chartH = 120;
  readonly chartW = computed(() => this.serie().length * (this.barW + this.gap));

  barAltura(total: number): number {
    return Math.round((total / this.maxSerie()) * 90);
  }

  constructor() {
    this.pedidosService.listar().subscribe({
      next: (pedidos) => {
        this.pedidos.set(pedidos);
        this.cargando.set(false);
      },
      error: () => this.cargando.set(false),
    });
  }
}
