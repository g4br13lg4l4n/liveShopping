import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import type { Categoria } from '../../core/models/categoria.model';

export interface CategoriaDialogData {
  modo: 'crear-raiz' | 'crear-sub' | 'editar';
  /** Solo en modo 'crear-sub': la categoría raíz bajo la que se crea. */
  categoriaPadre?: Categoria;
  /** Solo en modo 'editar': la categoría (o subcategoría) a editar. */
  categoria?: Categoria;
}

export interface CategoriaDialogResult {
  nombre: string;
  activa?: boolean;
}

@Component({
  selector: 'app-categoria-dialog',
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
    <h2 mat-dialog-title>{{ titulo }}</h2>
    <mat-dialog-content>
      @if (data.categoriaPadre) {
        <p class="contexto">Subcategoría de <strong>{{ data.categoriaPadre.nombre }}</strong></p>
      }
      <mat-form-field appearance="outline" class="campo">
        <mat-label>Nombre</mat-label>
        <input matInput [(ngModel)]="nombre" maxlength="80" (keydown.enter)="confirmar()" />
      </mat-form-field>

      @if (data.modo === 'editar') {
        <div class="activa-switch">
          <mat-slide-toggle [(ngModel)]="activa">Categoría activa</mat-slide-toggle>
        </div>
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
    .contexto {
      color: var(--muted);
      margin: 0 0 8px;
    }
    .activa-switch {
      margin-top: 4px;
    }
  `,
})
export class CategoriaDialog {
  protected readonly dialogRef = inject(MatDialogRef<CategoriaDialog, CategoriaDialogResult>);
  protected readonly data = inject<CategoriaDialogData>(MAT_DIALOG_DATA);

  nombre = this.data.categoria?.nombre ?? '';
  activa = this.data.categoria?.activa ?? true;

  private get esSubcategoria(): boolean {
    return !!this.data.categoriaPadre || !!this.data.categoria?.categoriaPadreId;
  }

  get titulo(): string {
    if (this.data.modo === 'crear-raiz') return 'Nueva categoría';
    if (this.data.modo === 'crear-sub') return 'Nueva subcategoría';
    return this.esSubcategoria ? 'Editar subcategoría' : 'Editar categoría';
  }

  confirmar() {
    if (!this.nombre.trim()) return;
    this.dialogRef.close({
      nombre: this.nombre.trim(),
      ...(this.data.modo === 'editar' ? { activa: this.activa } : {}),
    });
  }
}
