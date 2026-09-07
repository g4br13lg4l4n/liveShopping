import { Component, inject, signal } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { LucideCirclePlus, LucidePencil, LucideTrash2, LucideFlag } from '@lucide/angular';
import { EstadosProductoService } from '../../core/services/estados-producto.service';
import type { EstadoProducto } from '../../core/models/estado-producto.model';
import {
  EstadoProductoDialog,
  type EstadoProductoDialogData,
  type EstadoProductoDialogResult,
} from './estado-producto-dialog';

@Component({
  selector: 'app-estados-producto',
  standalone: true,
  imports: [
    MatCardModule,
    MatButtonModule,
    MatChipsModule,
    MatTooltipModule,
    LucideCirclePlus,
    LucidePencil,
    LucideTrash2,
    LucideFlag,
  ],
  templateUrl: './estados-producto.html',
  styleUrl: './estados-producto.scss',
})
export class EstadosProducto {
  private readonly estadosService = inject(EstadosProductoService);
  private readonly dialog = inject(MatDialog);

  readonly estados = signal<EstadoProducto[]>([]);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);

  constructor() {
    this.cargar();
  }

  cargar() {
    this.cargando.set(true);
    this.estadosService.listar().subscribe({
      next: (estados) => {
        this.estados.set(estados);
        this.cargando.set(false);
      },
      error: () => this.cargando.set(false),
    });
  }

  private abrirDialog(data: EstadoProductoDialogData) {
    this.error.set(null);
    const ref = this.dialog.open<EstadoProductoDialog, EstadoProductoDialogData, EstadoProductoDialogResult>(
      EstadoProductoDialog,
      { width: '440px', data },
    );
    ref.afterClosed().subscribe((resultado) => {
      if (!resultado) return;
      const peticion = data.estado
        ? this.estadosService.actualizar(data.estado.id, resultado)
        : this.estadosService.crear(resultado);
      peticion.subscribe({
        next: () => this.cargar(),
        error: (err) => this.error.set(err?.error?.message ?? 'No se pudo guardar el estado'),
      });
    });
  }

  crear() {
    this.abrirDialog({});
  }

  editar(estado: EstadoProducto) {
    this.abrirDialog({ estado });
  }

  eliminar(estado: EstadoProducto) {
    if (!confirm(`¿Eliminar el estado "${estado.nombre}"?`)) return;
    this.error.set(null);
    this.estadosService.eliminar(estado.id).subscribe({
      next: () => this.cargar(),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo eliminar el estado'),
    });
  }
}
