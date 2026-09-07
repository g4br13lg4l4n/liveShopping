import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import type {
  ColorEstadoProducto,
  EstadoProducto,
} from '../../core/models/estado-producto.model';

export interface EstadoProductoDialogData {
  estado?: EstadoProducto;
}

export interface EstadoProductoDialogResult {
  nombre: string;
  color: ColorEstadoProducto;
  disponibleParaVenta: boolean;
  bloqueaVenta: boolean;
  esEstadoAgotado: boolean;
  predeterminado: boolean;
  activo: boolean;
}

const ETIQUETAS_COLOR: Record<ColorEstadoProducto, string> = {
  good: 'Verde (disponible)',
  warn: 'Amarillo (atención)',
  bad: 'Rojo (problema)',
  muted: 'Gris (neutro)',
};

@Component({
  selector: 'app-estado-producto-dialog',
  standalone: true,
  imports: [
    FormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatSlideToggleModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ data.estado ? 'Editar estado' : 'Nuevo estado' }}</h2>
    <mat-dialog-content>
      <mat-form-field appearance="outline" class="campo">
        <mat-label>Nombre</mat-label>
        <input matInput [(ngModel)]="nombre" maxlength="60" />
      </mat-form-field>

      <mat-form-field appearance="outline" class="campo">
        <mat-label>Color del chip</mat-label>
        <mat-select [(ngModel)]="color">
          @for (c of colores; track c) {
            <mat-option [value]="c">{{ etiquetasColor[c] }}</mat-option>
          }
        </mat-select>
      </mat-form-field>

      <div class="switches">
        <mat-slide-toggle [(ngModel)]="disponibleParaVenta">
          Disponible para venta (aparece al armar un pedido)
        </mat-slide-toggle>
        <mat-slide-toggle [(ngModel)]="bloqueaVenta">
          Bloquea la venta (no se puede vender un producto en este estado)
        </mat-slide-toggle>
        <mat-slide-toggle [(ngModel)]="esEstadoAgotado">
          Estado de "sin stock" (se asigna solo cuando el stock llega a 0)
        </mat-slide-toggle>
        <mat-slide-toggle [(ngModel)]="predeterminado">
          Estado predeterminado para productos nuevos
        </mat-slide-toggle>
        <mat-slide-toggle [(ngModel)]="activo">Visible en el catálogo</mat-slide-toggle>
      </div>

      @if (esEstadoAgotado || predeterminado) {
        <p class="hint">Solo un estado puede tener esta bandera; se quitará del que la tenía.</p>
      }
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
    .switches {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin: 8px 0 4px;
    }
    .hint {
      color: var(--muted);
      font-size: 0.8rem;
      margin: 0;
    }
  `,
})
export class EstadoProductoDialog {
  protected readonly dialogRef = inject(MatDialogRef<EstadoProductoDialog, EstadoProductoDialogResult>);
  protected readonly data = inject<EstadoProductoDialogData>(MAT_DIALOG_DATA);

  protected readonly colores: ColorEstadoProducto[] = ['good', 'warn', 'bad', 'muted'];
  protected readonly etiquetasColor = ETIQUETAS_COLOR;

  nombre = this.data.estado?.nombre ?? '';
  color: ColorEstadoProducto = this.data.estado?.color ?? 'muted';
  disponibleParaVenta = this.data.estado?.disponibleParaVenta ?? false;
  bloqueaVenta = this.data.estado?.bloqueaVenta ?? false;
  esEstadoAgotado = this.data.estado?.esEstadoAgotado ?? false;
  predeterminado = this.data.estado?.predeterminado ?? false;
  activo = this.data.estado?.activo ?? true;

  confirmar() {
    if (!this.nombre.trim()) return;
    this.dialogRef.close({
      nombre: this.nombre.trim(),
      color: this.color,
      disponibleParaVenta: this.disponibleParaVenta,
      bloqueaVenta: this.bloqueaVenta,
      esEstadoAgotado: this.esEstadoAgotado,
      predeterminado: this.predeterminado,
      activo: this.activo,
    });
  }
}
