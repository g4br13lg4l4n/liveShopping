import { Component, inject, signal } from '@angular/core';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { FormsModule } from '@angular/forms';
import { Mapa, type UbicacionElegida } from '../../shared/mapa/mapa';
import type { Pedido } from '../../core/models/pedido.model';

export interface UbicacionEntregaDialogData {
  pedido: Pedido;
}

export interface UbicacionEntregaDialogResult {
  lat: number;
  lng: number;
  /** Guardar tambien el punto en la direccion del cliente, para que las
   * proximas entregas a ese domicilio ya nazcan ubicadas. */
  guardarEnDireccion: boolean;
}

/**
 * Ubica una entrega en el mapa desde la propia pantalla de Entregas: se
 * busca la direccion o se arrastra el pin. Es la unica forma de que una
 * entrega registrada con la direccion escrita a mano (sin coordenadas)
 * aparezca en el mapa de reparto.
 */
@Component({
  selector: 'app-ubicacion-entrega-dialog',
  standalone: true,
  imports: [FormsModule, MatDialogModule, MatButtonModule, MatSlideToggleModule, Mapa],
  template: `
    <h2 mat-dialog-title>Ubicar entrega #{{ data.pedido.numero }}</h2>
    <mat-dialog-content>
      <p class="datos">
        <strong>{{ data.pedido.cliente?.nombre || 'Cliente' }}</strong>
        @if (data.pedido.direccionEntrega || data.pedido.zonaEntrega) {
          <span class="direccion">{{ data.pedido.direccionEntrega || data.pedido.zonaEntrega }}</span>
        } @else {
          <span class="direccion sin-dato">Este pedido no tiene direccion escrita; busca el punto en el mapa.</span>
        }
      </p>

      <app-mapa
        modo="picker"
        [lat]="lat()"
        [lng]="lng()"
        (ubicacionElegida)="onUbicacionElegida($event)"
      />

      @if (data.pedido.direccionId) {
        <mat-slide-toggle [(ngModel)]="guardarEnDireccion">
          Recordar este punto en la direccion del cliente
        </mat-slide-toggle>
      } @else {
        <p class="nota">
          Este pedido tiene la direccion escrita a mano, asi que el punto se guarda solo en esta
          entrega.
        </p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="dialogRef.close()">Cancelar</button>
      <button
        mat-flat-button
        color="primary"
        type="button"
        [disabled]="lat() === null || lng() === null"
        (click)="confirmar()"
      >
        Guardar ubicacion
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .datos {
      margin: 0 0 10px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .direccion {
      color: var(--muted);
      font-size: 0.85rem;
    }
    .sin-dato {
      font-style: italic;
    }
    app-mapa {
      display: block;
      margin-bottom: 10px;
    }
    .nota {
      color: var(--muted);
      font-size: 0.8rem;
      margin: 0;
    }
  `,
})
export class UbicacionEntregaDialog {
  protected readonly dialogRef =
    inject(MatDialogRef<UbicacionEntregaDialog, UbicacionEntregaDialogResult>);
  protected readonly data = inject<UbicacionEntregaDialogData>(MAT_DIALOG_DATA);

  protected readonly lat = signal<number | null>(
    this.data.pedido.latEntrega != null ? Number(this.data.pedido.latEntrega) : null,
  );
  protected readonly lng = signal<number | null>(
    this.data.pedido.lngEntrega != null ? Number(this.data.pedido.lngEntrega) : null,
  );

  protected guardarEnDireccion = true;

  onUbicacionElegida(ubicacion: UbicacionElegida) {
    this.lat.set(ubicacion.lat);
    this.lng.set(ubicacion.lng);
  }

  confirmar() {
    const lat = this.lat();
    const lng = this.lng();
    if (lat === null || lng === null) return;
    this.dialogRef.close({
      lat,
      lng,
      // Solo tiene sentido si el pedido apunta a una direccion guardada.
      guardarEnDireccion: this.guardarEnDireccion && !!this.data.pedido.direccionId,
    });
  }
}
