import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { Mapa, type UbicacionElegida } from '../../shared/mapa/mapa';
import type { Direccion } from '../../core/models/direccion.model';

export interface DireccionDialogData {
  /** Presente solo al editar una direccion existente. */
  direccion?: Direccion;
}

export interface DireccionDialogResult {
  etiqueta: string;
  direccion: string;
  zona?: string;
  referenciasEntrega?: string;
  lat?: number;
  lng?: number;
  predeterminada?: boolean;
  activa?: boolean;
}

@Component({
  selector: 'app-direccion-dialog',
  standalone: true,
  imports: [
    FormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatSlideToggleModule,
    Mapa,
  ],
  template: `
    <h2 mat-dialog-title>{{ data.direccion ? 'Editar direccion' : 'Nueva direccion' }}</h2>
    <mat-dialog-content>
      <div class="grid">
        <mat-form-field appearance="outline">
          <mat-label>Etiqueta</mat-label>
          <input matInput [(ngModel)]="etiqueta" placeholder="Casa, Oficina..." maxlength="60" />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Zona / colonia</mat-label>
          <input matInput [(ngModel)]="zona" maxlength="100" />
        </mat-form-field>
      </div>

      <app-mapa
        modo="picker"
        [lat]="lat()"
        [lng]="lng()"
        (ubicacionElegida)="onUbicacionElegida($event)"
      />

      <mat-form-field appearance="outline" class="campo-ancho">
        <mat-label>Direccion</mat-label>
        <textarea matInput [(ngModel)]="direccionTexto" rows="2" maxlength="255"></textarea>
      </mat-form-field>
      <mat-form-field appearance="outline" class="campo-ancho">
        <mat-label>Referencias de entrega (opcional)</mat-label>
        <textarea matInput [(ngModel)]="referencias" rows="2"></textarea>
      </mat-form-field>

      <mat-slide-toggle [(ngModel)]="predeterminada">Usar como direccion predeterminada</mat-slide-toggle>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="dialogRef.close()">Cancelar</button>
      <button
        mat-flat-button
        color="primary"
        type="button"
        [disabled]="!direccionTexto.trim()"
        (click)="confirmar()"
      >
        Guardar
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    mat-dialog-content {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 380px;
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }
    .campo-ancho {
      width: 100%;
    }
    app-mapa {
      margin-bottom: 4px;
    }
  `,
})
export class DireccionDialog {
  protected readonly dialogRef = inject(MatDialogRef<DireccionDialog, DireccionDialogResult>);
  protected readonly data = inject<DireccionDialogData>(MAT_DIALOG_DATA);

  etiqueta = this.data.direccion?.etiqueta ?? '';
  direccionTexto = this.data.direccion?.direccion ?? '';
  zona = this.data.direccion?.zona ?? '';
  referencias = this.data.direccion?.referenciasEntrega ?? '';
  predeterminada = this.data.direccion?.predeterminada ?? false;

  protected readonly lat = signal<number | null>(
    this.data.direccion?.lat != null ? Number(this.data.direccion.lat) : null,
  );
  protected readonly lng = signal<number | null>(
    this.data.direccion?.lng != null ? Number(this.data.direccion.lng) : null,
  );

  onUbicacionElegida(ubicacion: UbicacionElegida) {
    this.lat.set(ubicacion.lat);
    this.lng.set(ubicacion.lng);
    // Solo autocompleta el texto si el usuario aun no habia escrito nada:
    // el buscador es un atajo, no debe pisar una direccion ya redactada.
    if (ubicacion.direccion && !this.direccionTexto.trim()) {
      this.direccionTexto = ubicacion.direccion;
    }
  }

  confirmar() {
    if (!this.direccionTexto.trim()) return;
    this.dialogRef.close({
      etiqueta: this.etiqueta.trim() || 'Principal',
      direccion: this.direccionTexto.trim(),
      zona: this.zona.trim() || undefined,
      referenciasEntrega: this.referencias.trim() || undefined,
      lat: this.lat() ?? undefined,
      lng: this.lng() ?? undefined,
      predeterminada: this.predeterminada,
    });
  }
}
