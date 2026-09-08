import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import type { Proveedor } from '../../core/models/proveedor.model';
import {
  ETIQUETAS_FUENTE,
  type FuenteProspecto,
  type GuardarProspectoPayload,
  type Prospecto,
} from '../../core/models/prospecto.model';

export interface ProspectoDialogData {
  prospecto?: Prospecto;
  proveedores: Proveedor[];
}

@Component({
  selector: 'app-prospecto-dialog',
  standalone: true,
  imports: [
    FormsModule,
    DecimalPipe,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ data.prospecto ? 'Editar prospecto' : 'Nuevo prospecto' }}</h2>
    <mat-dialog-content>
      <mat-form-field appearance="outline" class="ancho">
        <mat-label>Producto</mat-label>
        <input matInput [ngModel]="nombre()" (ngModelChange)="nombre.set($event)" maxlength="300" />
      </mat-form-field>

      <div class="grid">
        <mat-form-field appearance="outline">
          <mat-label>Fuente de la señal</mat-label>
          <mat-select [ngModel]="fuente()" (ngModelChange)="fuente.set($event)">
            @for (f of fuentes; track f) {
              <mat-option [value]="f">{{ etiquetasFuente[f] }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Posición (ranking)</mat-label>
          <input matInput type="number" [ngModel]="ranking()" (ngModelChange)="ranking.set($event)" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Subió/bajó posiciones</mat-label>
          <input matInput type="number" [ngModel]="cambio()" (ngModelChange)="cambio.set($event)" />
        </mat-form-field>
      </div>

      <h3>Lo que paga el mercado</h3>
      <div class="grid">
        <mat-form-field appearance="outline">
          <mat-label>Precio de mercado</mat-label>
          <input matInput type="number" step="any" [ngModel]="precioMercado()" (ngModelChange)="precioMercado.set($event)" />
        </mat-form-field>
      </div>

      <h3>Opción de compra</h3>
      <div class="grid">
        <mat-form-field appearance="outline">
          <mat-label>Proveedor</mat-label>
          <mat-select [ngModel]="proveedorId()" (ngModelChange)="proveedorId.set($event)">
            <mat-option value="">— Sin proveedor</mat-option>
            @for (p of data.proveedores; track p.id) {
              <mat-option [value]="p.id">{{ p.nombre }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Precio del paquete</mat-label>
          <input matInput type="number" step="any" [ngModel]="precioPaquete()" (ngModelChange)="precioPaquete.set($event)" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Piezas por paquete</mat-label>
          <input matInput type="number" min="1" [ngModel]="piezas()" (ngModelChange)="piezas.set($event)" />
        </mat-form-field>
      </div>
      <mat-form-field appearance="outline" class="ancho">
        <mat-label>Link de la oferta</mat-label>
        <input matInput [ngModel]="urlCompra()" (ngModelChange)="urlCompra.set($event)" placeholder="https://..." />
      </mat-form-field>

      <h3>Costos estimados</h3>
      <div class="grid">
        <mat-form-field appearance="outline">
          <mat-label>Empaque</mat-label>
          <input matInput type="number" step="any" [ngModel]="empaque()" (ngModelChange)="empaque.set($event)" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Envío</mat-label>
          <input matInput type="number" step="any" [ngModel]="envio()" (ngModelChange)="envio.set($event)" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Comisión (0-1)</mat-label>
          <input matInput type="number" step="any" [ngModel]="comision()" (ngModelChange)="comision.set($event)" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Merma (0-1)</mat-label>
          <input matInput type="number" step="any" [ngModel]="merma()" (ngModelChange)="merma.set($event)" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Margen objetivo (0-1)</mat-label>
          <input matInput type="number" step="any" [ngModel]="margenObjetivo()" (ngModelChange)="margenObjetivo.set($event)" />
        </mat-form-field>
      </div>

      @if (vistaPrevia(); as v) {
        <div class="previa" [class.alerta]="!v.alcanza">
          Costo por pieza: <strong>\${{ v.costoUnitario | number: '1.2-2' }}</strong>
          @if (v.margen !== null) {
            · Margen a precio de mercado:
            <strong>\${{ v.margen | number: '1.2-2' }} ({{ v.margenPct | number: '1.0-1' }}%)</strong>
          }
          @if (!v.alcanza && v.precioSugerido !== null) {
            <div class="nota">
              Para tu margen objetivo tendrías que vender a \${{ v.precioSugerido | number: '1.2-2' }},
              arriba de lo que paga el mercado.
            </div>
          }
        </div>
      }

      <mat-form-field appearance="outline" class="ancho">
        <mat-label>Notas</mat-label>
        <textarea matInput rows="2" [ngModel]="notas()" (ngModelChange)="notas.set($event)"></textarea>
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="dialogRef.close()">Cancelar</button>
      <button mat-flat-button color="primary" type="button" [disabled]="!nombre().trim()" (click)="confirmar()">
        Guardar
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .ancho {
      width: 100%;
      display: block;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
      gap: 0 10px;
    }
    .grid mat-form-field {
      width: 100%;
    }
    h3 {
      margin: 6px 0 2px;
      font-size: 0.9rem;
      color: var(--muted);
    }
    .previa {
      border: 1px solid var(--good);
      color: var(--good);
      border-radius: 8px;
      padding: 8px 10px;
      font-size: 0.85rem;
      margin-bottom: 10px;
    }
    .previa.alerta {
      border-color: var(--warn);
      color: var(--warn);
    }
    .nota {
      margin-top: 4px;
      font-size: 0.8rem;
    }
  `,
})
export class ProspectoDialog {
  protected readonly dialogRef = inject(MatDialogRef<ProspectoDialog, GuardarProspectoPayload>);
  protected readonly data = inject<ProspectoDialogData>(MAT_DIALOG_DATA);

  protected readonly etiquetasFuente = ETIQUETAS_FUENTE;
  protected readonly fuentes = Object.keys(ETIQUETAS_FUENTE) as FuenteProspecto[];

  private readonly p = this.data.prospecto;
  private num(v: string | null | undefined): number | null {
    return v !== null && v !== undefined ? Number(v) : null;
  }

  protected readonly nombre = signal(this.p?.nombre ?? '');
  protected readonly fuente = signal<FuenteProspecto>(this.p?.fuente ?? 'merchant_center');
  protected readonly ranking = signal<number | null>(this.p?.rankingPopularidad ?? null);
  protected readonly cambio = signal<number | null>(this.p?.cambioRanking ?? null);
  protected readonly precioMercado = signal<number | null>(this.num(this.p?.precioMercado));
  protected readonly proveedorId = signal<string>(this.p?.proveedorId ?? '');
  protected readonly urlCompra = signal(this.p?.urlCompra ?? '');
  protected readonly precioPaquete = signal<number | null>(this.num(this.p?.precioPaquete));
  protected readonly piezas = signal<number>(this.p?.piezasPaquete ?? 1);
  protected readonly empaque = signal<number>(this.num(this.p?.empaque) ?? 0);
  protected readonly envio = signal<number>(this.num(this.p?.envio) ?? 0);
  protected readonly comision = signal<number>(this.num(this.p?.comisionPct) ?? 0);
  protected readonly merma = signal<number>(this.num(this.p?.mermaPct) ?? 0);
  protected readonly margenObjetivo = signal<number>(this.num(this.p?.margenObjetivoPct) ?? 0.5);
  protected readonly notas = signal(this.p?.notas ?? '');

  /** Misma cuenta que hace el backend, para ver el efecto mientras se
   * captura (la cifra que manda sigue siendo la del servidor). */
  protected readonly vistaPrevia = computed(() => {
    const paquete = Number(this.precioPaquete());
    const piezas = Number(this.piezas());
    if (!paquete || piezas < 1) return null;

    const costoUnitario = Math.round((paquete / piezas) * 100) / 100;
    const fijos = costoUnitario + Number(this.empaque()) + Number(this.envio());
    const denominador = 1 - Number(this.comision()) - Number(this.margenObjetivo());
    const precioSugerido = denominador > 0 ? Math.round((fijos / denominador) * 100) / 100 : null;

    const mercado = this.precioMercado();
    if (mercado === null || !mercado) {
      return { costoUnitario, margen: null, margenPct: null, precioSugerido, alcanza: true };
    }

    const margen =
      mercado - costoUnitario - Number(this.empaque()) - mercado * Number(this.comision()) -
      Number(this.envio()) - costoUnitario * Number(this.merma());
    return {
      costoUnitario,
      margen: Math.round(margen * 100) / 100,
      margenPct: (margen / mercado) * 100,
      precioSugerido,
      alcanza: precioSugerido !== null && precioSugerido <= mercado,
    };
  });

  protected confirmar() {
    if (!this.nombre().trim()) return;
    this.dialogRef.close({
      nombre: this.nombre().trim(),
      fuente: this.fuente(),
      rankingPopularidad: this.ranking() ?? undefined,
      cambioRanking: this.cambio() ?? undefined,
      precioMercado: this.precioMercado() ?? undefined,
      proveedorId: this.proveedorId() || undefined,
      urlCompra: this.urlCompra().trim() || undefined,
      precioPaquete: this.precioPaquete() ?? undefined,
      piezasPaquete: Number(this.piezas()) || 1,
      empaque: Number(this.empaque()) || 0,
      envio: Number(this.envio()) || 0,
      comisionPct: Number(this.comision()) || 0,
      mermaPct: Number(this.merma()) || 0,
      margenObjetivoPct: Number(this.margenObjetivo()) || 0,
      notas: this.notas().trim() || undefined,
    });
  }
}
