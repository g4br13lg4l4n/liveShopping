import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideCirclePlus, LucideRadio, LucideTrendingUp } from '@lucide/angular';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatTimepickerModule } from '@angular/material/timepicker';
import { LivesService } from '../../core/services/lives.service';
import type { EstadoLive, Live, PlataformaLive } from '../../core/models/live.model';

const ETIQUETAS_PLATAFORMA: Record<PlataformaLive, string> = {
  tiktok: 'TikTok',
  facebook: 'Facebook',
  instagram: 'Instagram',
  otro: 'Otro',
};

const ETIQUETAS_ESTADO_LIVE: Record<EstadoLive, string> = {
  planeado: 'Planeado',
  en_vivo: 'En vivo',
  finalizado: 'Finalizado',
};

/** Clase de <span class="badge"> (ver styles.scss): mismo criterio que el
 * resto de la app (pendiente/neutral = muted, resultado = good). */
function badgeEstadoLive(estado: EstadoLive): 'good' | 'warn' | 'muted' {
  if (estado === 'en_vivo') return 'warn';
  if (estado === 'finalizado') return 'good';
  return 'muted';
}

/** Redondea la hora actual al siguiente múltiplo de 15 minutos, para que el
 * timepicker abra con una sugerencia razonable en vez de una hora exacta al
 * segundo. */
function horaSugerida(): Date {
  const ahora = new Date();
  const minutos = Math.ceil(ahora.getMinutes() / 15) * 15;
  ahora.setMinutes(minutos, 0, 0);
  return ahora;
}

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
    MatDatepickerModule,
    MatTimepickerModule,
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
  readonly liveActivo = signal<Live | null>(null);
  readonly cambiandoId = signal<string | null>(null);
  readonly errorEstado = signal<string | null>(null);

  readonly ETIQUETAS_PLATAFORMA = ETIQUETAS_PLATAFORMA;
  readonly ETIQUETAS_ESTADO_LIVE = ETIQUETAS_ESTADO_LIVE;
  readonly badgeEstadoLive = badgeEstadoLive;
  readonly plataformas = Object.keys(ETIQUETAS_PLATAFORMA) as PlataformaLive[];

  // Fecha y hora se capturan por separado (mat-datepicker + mat-timepicker,
  // dos componentes visuales de calendario/reloj) y se combinan en un solo
  // Date al guardar.
  fechaSeleccionada: Date | null = new Date();
  horaSeleccionada: Date | null = horaSugerida();
  plataforma: PlataformaLive = 'tiktok';

  /** No se pueden calendarizar fechas pasadas: el calendario deshabilita
   * cualquier día anterior a hoy. */
  readonly fechaMinima = new Date();

  constructor() {
    this.cargar();
  }

  /** Si la fecha elegida es hoy, tampoco se puede elegir una hora ya pasada;
   * en cualquier otro día no hay restricción de hora. */
  horaMinima(): Date | null {
    if (!this.fechaSeleccionada) return null;
    const ahora = new Date();
    const esHoy =
      this.fechaSeleccionada.getFullYear() === ahora.getFullYear() &&
      this.fechaSeleccionada.getMonth() === ahora.getMonth() &&
      this.fechaSeleccionada.getDate() === ahora.getDate();
    return esHoy ? ahora : null;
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
    this.livesService.obtenerActivo().subscribe((live) => this.liveActivo.set(live));
  }

  iniciar(live: Live) {
    this.errorEstado.set(null);
    this.cambiandoId.set(live.id);
    this.livesService.iniciar(live.id).subscribe({
      next: () => {
        this.cambiandoId.set(null);
        this.cargar();
      },
      error: (err) => {
        this.cambiandoId.set(null);
        this.errorEstado.set(err?.error?.message ?? 'No se pudo iniciar el live');
      },
    });
  }

  finalizar(live: Live) {
    this.errorEstado.set(null);
    this.cambiandoId.set(live.id);
    this.livesService.finalizar(live.id).subscribe({
      next: () => {
        this.cambiandoId.set(null);
        this.cargar();
      },
      error: (err) => {
        this.cambiandoId.set(null);
        this.errorEstado.set(err?.error?.message ?? 'No se pudo finalizar el live');
      },
    });
  }

  crearLive() {
    if (!this.fechaSeleccionada || !this.horaSeleccionada) return;

    const fechaHora = new Date(this.fechaSeleccionada);
    fechaHora.setHours(
      this.horaSeleccionada.getHours(),
      this.horaSeleccionada.getMinutes(),
      0,
      0,
    );

    // Respaldo por si el formulario quedo abierto y el reloj avanzo mas alla
    // de la hora elegida (el datepicker/timepicker ya evitan esto en la UI).
    if (fechaHora.getTime() < Date.now()) return;

    this.guardando.set(true);
    this.livesService
      .crear({ fecha: fechaHora.toISOString(), plataforma: this.plataforma })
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
