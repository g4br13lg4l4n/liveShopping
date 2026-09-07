import { Component, inject } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import type { Pedido } from '../../core/models/pedido.model';
import type { MetodoPago } from '../../core/models/pago.model';

export interface AbonoDialogData {
  pedido: Pedido;
  metodos: MetodoPago[];
  etiquetasMetodo: Record<MetodoPago, string>;
  montoSugerido: number;
}

export interface AbonoDialogResult {
  metodo: MetodoPago;
  monto: number;
}

@Component({
  selector: 'app-abono-dialog',
  standalone: true,
  imports: [FormsModule, CurrencyPipe, MatDialogModule, MatFormFieldModule, MatSelectModule, MatInputModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>Registrar abono — #{{ data.pedido.numero }}</h2>
    <mat-dialog-content>
      <p class="saldo">
        {{ data.pedido.cliente?.nombre }} · Saldo pendiente: {{ data.montoSugerido | currency: 'MXN' }}
      </p>
      <mat-form-field appearance="outline" class="campo">
        <mat-label>Método de pago</mat-label>
        <mat-select [(ngModel)]="metodo">
          @for (m of data.metodos; track m) {
            <mat-option [value]="m">{{ data.etiquetasMetodo[m] }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <mat-form-field appearance="outline" class="campo">
        <mat-label>Monto</mat-label>
        <input matInput type="number" min="0.01" step="any" [(ngModel)]="monto" />
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button (click)="dialogRef.close()">Cancelar</button>
      <button mat-flat-button color="primary" [disabled]="monto <= 0" (click)="dialogRef.close({ metodo, monto })">
        Registrar
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .campo {
      width: 100%;
      display: block;
      margin-top: 6px;
    }
    .saldo {
      color: var(--muted);
      margin: 0 0 4px;
    }
  `,
})
export class AbonoDialog {
  protected readonly dialogRef = inject(MatDialogRef<AbonoDialog, AbonoDialogResult>);
  protected readonly data = inject<AbonoDialogData>(MAT_DIALOG_DATA);

  metodo: MetodoPago = this.data.metodos[0] ?? 'efectivo';
  monto = this.data.montoSugerido;
}
