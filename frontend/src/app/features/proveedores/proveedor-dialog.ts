import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import type { Proveedor } from '../../core/models/proveedor.model';

export interface ProveedorDialogData {
  proveedor?: Proveedor;
}

export interface ProveedorDialogResult {
  nombre: string;
  notas: string | null;
  activo: boolean;
}

@Component({
  selector: 'app-proveedor-dialog',
  standalone: true,
  imports: [
    FormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatSlideToggleModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ data.proveedor ? 'Editar proveedor' : 'Nuevo proveedor' }}</h2>
    <mat-dialog-content>
      <mat-form-field appearance="outline" class="campo">
        <mat-label>Nombre</mat-label>
        <input matInput [(ngModel)]="nombre" maxlength="120" placeholder="Temu, Amazon, Mercado Libre..." />
      </mat-form-field>

      <mat-form-field appearance="outline" class="campo">
        <mat-label>Notas</mat-label>
        <textarea
          matInput
          rows="3"
          [(ngModel)]="notas"
          placeholder="Link de la tienda, tiempos de entrega, contacto..."
        ></textarea>
      </mat-form-field>

      <mat-slide-toggle [(ngModel)]="activo">Visible en el catálogo</mat-slide-toggle>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="dialogRef.close()">Cancelar</button>
      <button mat-flat-button color="primary" type="button" [disabled]="!nombre.trim()" (click)="confirmar()">
        Guardar
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .campo {
      width: 100%;
      display: block;
      margin-top: 6px;
    }
  `,
})
export class ProveedorDialog {
  protected readonly dialogRef = inject(MatDialogRef<ProveedorDialog, ProveedorDialogResult>);
  protected readonly data = inject<ProveedorDialogData>(MAT_DIALOG_DATA);

  nombre = this.data.proveedor?.nombre ?? '';
  notas = this.data.proveedor?.notas ?? '';
  activo = this.data.proveedor?.activo ?? true;

  confirmar() {
    if (!this.nombre.trim()) return;
    this.dialogRef.close({
      nombre: this.nombre.trim(),
      notas: this.notas.trim() || null,
      activo: this.activo,
    });
  }
}
