import { Component, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import type { Categoria } from '../../core/models/categoria.model';
import type { EstadoProducto } from '../../core/models/estado-producto.model';
import type { Prospecto } from '../../core/models/prospecto.model';

export interface ComprarDialogData {
  prospecto: Prospecto;
  categorias: { id: string; etiqueta: string }[];
  estados: EstadoProducto[];
}

export interface ComprarDialogResult {
  sku: string;
  stockDisponible: number;
  categoriaId?: string;
  estadoId?: string;
  temporada?: string;
}

/** Al comprar, el prospecto se convierte en producto del catalogo con el
 * costo por pieza ya calculado del paquete. */
@Component({
  selector: 'app-comprar-dialog',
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
    <h2 mat-dialog-title>Comprar y dar de alta</h2>
    <mat-dialog-content>
      <p class="producto">{{ data.prospecto.nombre }}</p>
      @if (data.prospecto.evaluacion; as e) {
        <p class="costo">
          Costo por pieza: <strong>\${{ e.costoUnitario | number: '1.2-2' }}</strong>
          @if (e.inversionPaquete !== null) {
            · Inversión del paquete: <strong>\${{ e.inversionPaquete | number: '1.2-2' }}</strong>
          }
        </p>
      }

      <div class="grid">
        <mat-form-field appearance="outline">
          <mat-label>SKU</mat-label>
          <input matInput [ngModel]="sku()" (ngModelChange)="sku.set($event)" maxlength="60" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Piezas que compraste</mat-label>
          <input matInput type="number" min="0" [ngModel]="stock()" (ngModelChange)="stock.set($event)" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Categoría</mat-label>
          <mat-select [ngModel]="categoriaId()" (ngModelChange)="categoriaId.set($event)">
            <mat-option value="">— Sin categoría</mat-option>
            @for (c of data.categorias; track c.id) {
              <mat-option [value]="c.id">{{ c.etiqueta }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Estado</mat-label>
          <mat-select [ngModel]="estadoId()" (ngModelChange)="estadoId.set($event)">
            <mat-option value="">— Predeterminado</mat-option>
            @for (e of data.estados; track e.id) {
              <mat-option [value]="e.id">{{ e.nombre }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Temporada</mat-label>
          <input matInput [ngModel]="temporada()" (ngModelChange)="temporada.set($event)" />
        </mat-form-field>
      </div>
      <p class="ayuda">
        Se creará el producto con el costo, proveedor y margen objetivo que ya capturaste aquí.
      </p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="dialogRef.close()">Cancelar</button>
      <button mat-flat-button color="primary" type="button" [disabled]="!sku().trim()" (click)="confirmar()">
        Comprar
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .producto {
      font-weight: 600;
      margin: 0 0 2px;
    }
    .costo {
      color: var(--muted);
      font-size: 0.85rem;
      margin: 0 0 10px;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
      gap: 0 10px;
    }
    .grid mat-form-field {
      width: 100%;
    }
    .ayuda {
      color: var(--muted);
      font-size: 0.8rem;
      margin: 0;
    }
  `,
})
export class ComprarDialog {
  protected readonly dialogRef = inject(MatDialogRef<ComprarDialog, ComprarDialogResult>);
  protected readonly data = inject<ComprarDialogData>(MAT_DIALOG_DATA);

  protected readonly sku = signal('');
  protected readonly stock = signal<number>(this.data.prospecto.piezasPaquete ?? 1);
  protected readonly categoriaId = signal('');
  protected readonly estadoId = signal('');
  protected readonly temporada = signal('');

  protected confirmar() {
    if (!this.sku().trim()) return;
    this.dialogRef.close({
      sku: this.sku().trim(),
      stockDisponible: Number(this.stock()) || 0,
      categoriaId: this.categoriaId() || undefined,
      estadoId: this.estadoId() || undefined,
      temporada: this.temporada().trim() || undefined,
    });
  }
}
