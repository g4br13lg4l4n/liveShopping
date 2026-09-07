import { Component, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { LucideTrophy, LucideRefreshCcw, LucideChartColumn } from '@lucide/angular';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatTableModule } from '@angular/material/table';
import { MatChipsModule } from '@angular/material/chips';
import { ReportesService } from '../../core/services/reportes.service';
import type { ProductoGanador, ReposicionSugerida, DesempenoPlataforma } from '../../core/models/reporte.model';

type Pestana = 'ganadores' | 'reposicion' | 'plataforma';

const ETIQUETAS_CANAL: Record<string, string> = {
  live_tiktok: 'Live TikTok',
  facebook: 'Facebook',
  instagram: 'Instagram',
  whatsapp: 'WhatsApp',
  otro: 'Otro',
};

@Component({
  selector: 'app-reportes',
  standalone: true,
  imports: [DecimalPipe, LucideTrophy, LucideRefreshCcw, LucideChartColumn, MatButtonToggleModule, MatTableModule, MatChipsModule],
  templateUrl: './reportes.html',
  styleUrl: './reportes.scss',
})
export class Reportes {
  private readonly reportesService = inject(ReportesService);

  readonly pestana = signal<Pestana>('ganadores');
  readonly cargando = signal(false);

  readonly ganadores = signal<ProductoGanador[]>([]);
  readonly reposicion = signal<ReposicionSugerida[]>([]);
  readonly plataformas = signal<DesempenoPlataforma[]>([]);

  readonly etiquetasCanal = ETIQUETAS_CANAL;

  readonly columnasGanadores = ['sku', 'nombre', 'unidades', 'ingreso', 'ganancia', 'margen', 'pedidos', 'clientes', 'lives'];
  readonly columnasReposicion = ['sku', 'nombre', 'stock', 'vendido', 'promedio', 'sugeridas'];
  readonly columnasPlataforma = ['canal', 'pedidos', 'unidades', 'ventas', 'ganancia', 'ticket', 'lives', 'conversion'];

  constructor() {
    this.cargarTodo();
  }

  cambiarPestana(p: Pestana) {
    this.pestana.set(p);
  }

  cargarTodo() {
    this.cargando.set(true);
    this.reportesService.productosGanadores({ limite: 20 }).subscribe((r) => this.ganadores.set(r));
    this.reportesService.reposicionSugerida({}).subscribe((r) => this.reposicion.set(r));
    this.reportesService.desempenoPorPlataforma({}).subscribe((r) => {
      this.plataformas.set(r);
      this.cargando.set(false);
    });
  }

  etiquetaCanal(canal: string): string {
    return this.etiquetasCanal[canal] ?? canal;
  }

  claseMargen(clasificacion: string): string {
    switch (clasificacion) {
      case 'bajo_minimo':
        return 'bad';
      case 'aceptable':
        return 'warn';
      default:
        return 'good';
    }
  }
}
