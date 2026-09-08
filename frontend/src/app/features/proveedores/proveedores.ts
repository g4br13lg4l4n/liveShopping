import { Component, inject, signal } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { LucideCirclePlus, LucidePencil, LucideTrash2, LucidePackage } from '@lucide/angular';
import { ProveedoresService } from '../../core/services/proveedores.service';
import type { Proveedor } from '../../core/models/proveedor.model';
import {
  ProveedorDialog,
  type ProveedorDialogData,
  type ProveedorDialogResult,
} from './proveedor-dialog';

@Component({
  selector: 'app-proveedores',
  standalone: true,
  imports: [
    MatCardModule,
    MatButtonModule,
    MatChipsModule,
    MatTooltipModule,
    LucideCirclePlus,
    LucidePencil,
    LucideTrash2,
    LucidePackage,
  ],
  templateUrl: './proveedores.html',
  styleUrl: './proveedores.scss',
})
export class Proveedores {
  private readonly proveedoresService = inject(ProveedoresService);
  private readonly dialog = inject(MatDialog);

  readonly proveedores = signal<Proveedor[]>([]);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);

  constructor() {
    this.cargar();
  }

  cargar() {
    this.cargando.set(true);
    this.proveedoresService.listar().subscribe({
      next: (proveedores) => {
        this.proveedores.set(proveedores);
        this.cargando.set(false);
      },
      error: () => this.cargando.set(false),
    });
  }

  private abrirDialog(data: ProveedorDialogData) {
    this.error.set(null);
    const ref = this.dialog.open<ProveedorDialog, ProveedorDialogData, ProveedorDialogResult>(
      ProveedorDialog,
      { width: '440px', data },
    );
    ref.afterClosed().subscribe((resultado) => {
      if (!resultado) return;
      const peticion = data.proveedor
        ? this.proveedoresService.actualizar(data.proveedor.id, resultado)
        : this.proveedoresService.crear(resultado);
      peticion.subscribe({
        next: () => this.cargar(),
        error: (err) => this.error.set(err?.error?.message ?? 'No se pudo guardar el proveedor'),
      });
    });
  }

  crear() {
    this.abrirDialog({});
  }

  editar(proveedor: Proveedor) {
    this.abrirDialog({ proveedor });
  }

  eliminar(proveedor: Proveedor) {
    if (!confirm(`¿Eliminar el proveedor "${proveedor.nombre}"?`)) return;
    this.error.set(null);
    this.proveedoresService.eliminar(proveedor.id).subscribe({
      next: () => this.cargar(),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo eliminar el proveedor'),
    });
  }
}
