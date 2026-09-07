import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideCirclePlus, LucideRadio, LucideTrendingUp } from '@lucide/angular';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { LivesService } from '../../core/services/lives.service';
import type { Live, PlataformaLive } from '../../core/models/live.model';

const ETIQUETAS_PLATAFORMA: Record<PlataformaLive, string> = {
  tiktok: 'TikTok',
  facebook: 'Facebook',
  instagram: 'Instagram',
  otro: 'Otro',
};

@Component({
  selector: 'app-lives',
  standalone: true,
  imports: [
    FormsModule,
    CurrencyPipe,
    DatePipe,
    LucideCirclePlus,
    LucideRadio,
    LucideTrendingUp,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
  ],
  templateUrl: './lives.html',
  styleUrl: './lives.scss',
})
export class Lives {
  private readonly livesService = inject(LivesService);

  readonly lives = signal<Live[]>([]);
  readonly cargando = signal(true);
  readonly mostrarForm = signal(false);
  readonly guardando = signal(false);
  readonly seleccionadoId = signal<string | null>(null);
  readonly cargandoDetalle = signal(false);
  readonly detalle = signal<Live | null>(null);

  readonly ETIQUETAS_PLATAFORMA = ETIQUETAS_PLATAFORMA;
  readonly plataformas = Object.keys(ETIQUETAS_PLATAFORMA) as PlataformaLive[];

  fecha = new Date().toISOString().slice(0, 16);
  plataforma: PlataformaLive = 'tiktok';

  constructor() {
    this.cargar();
  }

  cargar() {
    this.cargando.set(true);
    this.livesService.listar().subscribe({
      next: (lives) => {
        this.lives.set(lives);
        this.cargando.set(false);
      },
      error: () => this.cargando.set(false),
    });
  }

  crearLive() {
    if (!this.fecha) return;
    this.guardando.set(true);
    this.livesService
      .crear({ fecha: new Date(this.fecha).toISOString(), plataforma: this.plataforma })
      .subscribe({
        next: () => {
          this.guardando.set(false);
          this.mostrarForm.set(false);
          this.cargar();
        },
        error: () => this.guardando.set(false),
      });
  }

  verDetalle(live: Live) {
    if (this.seleccionadoId() === live.id) {
      this.seleccionadoId.set(null);
      this.detalle.set(null);
      return;
    }
    this.seleccionadoId.set(live.id);
    this.cargandoDetalle.set(true);
    this.livesService.obtener(live.id).subscribe({
      next: (l) => {
        this.detalle.set(l);
        this.cargandoDetalle.set(false);
      },
      error: () => this.cargandoDetalle.set(false),
    });
  }
}
