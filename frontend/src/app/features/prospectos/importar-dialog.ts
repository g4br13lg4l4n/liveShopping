import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import {
  leerArchivoReporte,
  parsearReporteMerchantCenter,
} from '../../core/services/merchant-center.util';
import type { FilaImportacion } from '../../core/models/prospecto.model';

export interface ImportarDialogResult {
  fuenteDetalle?: string;
  filas: FilaImportacion[];
}

/** Tope de filas por importacion (el backend valida lo mismo). Un export
 * de una sola categoria trae ~9,000 productos: importarlos todos
 * convertiria el catalogo en ruido, asi que se selecciona a mano. */
const MAX_SELECCION = 500;

/**
 * Importa una SELECCION del reporte de Merchant Center. El archivo se lee
 * y se filtra en el navegador; al backend solo viajan los productos
 * elegidos.
 */
@Component({
  selector: 'app-importar-dialog',
  standalone: true,
  imports: [
    FormsModule,
    DecimalPipe,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatCheckboxModule,
  ],
  template: `
    <h2 mat-dialog-title>Importar reporte de Merchant Center</h2>
    <mat-dialog-content>
      @if (filas().length === 0) {
        <p class="ayuda">
          En Merchant Center: <strong>Estadísticas → Productos populares</strong>, filtra por país y
          categoría, y descarga el reporte con el botón de descarga. Súbelo aquí tal cual.
        </p>
        <input type="file" accept=".csv,.tsv,.txt" (change)="onArchivo($event)" />
        @if (error()) {
          <p class="error">{{ error() }}</p>
        }
      } @else {
        <p class="resumen">
          <strong>{{ filas().length | number }}</strong> productos en el archivo
          @if (fuenteDetalle()) {
            · <span class="contexto">{{ fuenteDetalle() }}</span>
          }
        </p>

        <p class="ayuda">
          Filtra por el rango de precio que tenga sentido para tus lives y quédate solo con los
          candidatos reales — importar todo no ayuda.
        </p>

        <div class="filtros">
          <mat-form-field appearance="outline">
            <mat-label>Precio desde</mat-label>
            <input matInput type="number" [ngModel]="precioDesde()" (ngModelChange)="precioDesde.set($event)" />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Precio hasta</mat-label>
            <input matInput type="number" [ngModel]="precioHasta()" (ngModelChange)="precioHasta.set($event)" />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Posición máxima</mat-label>
            <input matInput type="number" [ngModel]="rankMaximo()" (ngModelChange)="rankMaximo.set($event)" />
          </mat-form-field>
          <mat-form-field appearance="outline" class="campo-texto">
            <mat-label>Buscar en el título</mat-label>
            <input matInput [ngModel]="texto()" (ngModelChange)="texto.set($event)" placeholder="cortina, organizador, navidad..." />
          </mat-form-field>
        </div>

        <div class="acciones-seleccion">
          <span>
            {{ filtradas().length | number }} coinciden ·
            <strong>{{ seleccionadas().size | number }}</strong> seleccionados
          </span>
          <button mat-button type="button" (click)="seleccionarVisibles()">
            Seleccionar los {{ filtradas().length | number }} filtrados
          </button>
          <button mat-button type="button" (click)="limpiarSeleccion()">Limpiar</button>
        </div>

        @if (excedeTope()) {
          <p class="error">
            Máximo {{ MAX_SELECCION | number }} por importación. Afina los filtros.
          </p>
        }

        <div class="lista">
          @for (f of filtradas().slice(0, 200); track f.nombre) {
            <label class="fila">
              <mat-checkbox
                [checked]="seleccionadas().has(f.nombre)"
                (change)="alternar(f)"
              ></mat-checkbox>
              <span class="rank">#{{ f.rankingPopularidad ?? '—' }}</span>
              <span class="titulo">{{ f.nombre }}</span>
              <span class="precio">
                @if (f.precioMercadoMin != null) {
                  \${{ f.precioMercadoMin | number: '1.0-0' }}
                  @if (f.precioMercadoMax && f.precioMercadoMax !== f.precioMercadoMin) {
                    – \${{ f.precioMercadoMax | number: '1.0-0' }}
                  }
                } @else {
                  —
                }
              </span>
            </label>
          }
          @if (filtradas().length > 200) {
            <p class="ayuda">
              Se muestran los primeros 200 de {{ filtradas().length | number }}. "Seleccionar los
              filtrados" toma todos.
            </p>
          }
        </div>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="dialogRef.close()">Cancelar</button>
      <button
        mat-flat-button
        color="primary"
        type="button"
        [disabled]="seleccionadas().size === 0 || excedeTope()"
        (click)="confirmar()"
      >
        Importar {{ seleccionadas().size || '' }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .ayuda {
      color: var(--muted);
      font-size: 0.85rem;
    }
    .error {
      color: var(--bad);
      font-size: 0.85rem;
    }
    .resumen {
      margin: 0 0 4px;
    }
    .contexto {
      color: var(--muted);
    }
    .filtros {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
      gap: 0 10px;
    }
    .filtros mat-form-field {
      width: 100%;
    }
    .campo-texto {
      grid-column: 1 / -1;
    }
    .acciones-seleccion {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      font-size: 0.85rem;
      margin-bottom: 6px;
    }
    .lista {
      max-height: 340px;
      overflow-y: auto;
      border: 1px solid var(--border);
      border-radius: 8px;
    }
    .fila {
      display: grid;
      grid-template-columns: 40px 56px 1fr 110px;
      align-items: center;
      gap: 6px;
      padding: 4px 8px;
      border-bottom: 1px solid var(--border);
      font-size: 0.85rem;
      cursor: pointer;
    }
    .fila:last-child {
      border-bottom: none;
    }
    .rank {
      color: var(--muted);
    }
    .titulo {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .precio {
      text-align: right;
      white-space: nowrap;
    }
  `,
})
export class ImportarDialog {
  protected readonly dialogRef = inject(MatDialogRef<ImportarDialog, ImportarDialogResult>);
  protected readonly MAX_SELECCION = MAX_SELECCION;

  protected readonly filas = signal<FilaImportacion[]>([]);
  protected readonly fuenteDetalle = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly seleccionadas = signal<Set<string>>(new Set());

  // Signals (no propiedades planas): un computed solo se recalcula si lo
  // que lee es un signal, si no el filtro se quedaria congelado.
  protected readonly precioDesde = signal<number | null>(null);
  protected readonly precioHasta = signal<number | null>(null);
  protected readonly rankMaximo = signal<number | null>(null);
  protected readonly texto = signal('');

  protected readonly filtradas = computed<FilaImportacion[]>(() => {
    const desde = this.precioDesde();
    const hasta = this.precioHasta();
    const rank = this.rankMaximo();
    const txt = this.texto().trim().toLowerCase();

    return this.filas().filter((f) => {
      const precio = f.precioMercadoMin ?? null;
      if (desde != null && (precio == null || precio < desde)) return false;
      if (hasta != null && (precio == null || precio > hasta)) return false;
      if (rank != null && (f.rankingPopularidad == null || f.rankingPopularidad > rank)) return false;
      if (txt && !f.nombre.toLowerCase().includes(txt)) return false;
      return true;
    });
  });

  protected readonly excedeTope = computed(() => this.seleccionadas().size > MAX_SELECCION);

  protected async onArchivo(evento: Event) {
    const archivo = (evento.target as HTMLInputElement).files?.[0];
    if (!archivo) return;
    this.error.set(null);
    try {
      const contenido = await leerArchivoReporte(archivo);
      const reporte = parsearReporteMerchantCenter(contenido);
      if (reporte.filas.length === 0) {
        this.error.set('No se encontraron productos en el archivo. ¿Es el reporte de Merchant Center?');
        return;
      }
      this.filas.set(reporte.filas);
      this.fuenteDetalle.set(reporte.fuenteDetalle);
    } catch {
      this.error.set('No se pudo leer el archivo.');
    }
  }

  protected alternar(fila: FilaImportacion) {
    this.seleccionadas.update((set) => {
      const copia = new Set(set);
      if (copia.has(fila.nombre)) copia.delete(fila.nombre);
      else copia.add(fila.nombre);
      return copia;
    });
  }

  protected seleccionarVisibles() {
    this.seleccionadas.set(new Set(this.filtradas().map((f) => f.nombre)));
  }

  protected limpiarSeleccion() {
    this.seleccionadas.set(new Set());
  }

  protected confirmar() {
    const elegidas = this.seleccionadas();
    this.dialogRef.close({
      fuenteDetalle: this.fuenteDetalle() ?? undefined,
      filas: this.filas().filter((f) => elegidas.has(f.nombre)),
    });
  }
}
