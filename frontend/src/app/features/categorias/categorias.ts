import { Component, inject, signal } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { LucideCirclePlus, LucidePencil, LucideTrash2, LucideTags } from '@lucide/angular';
import { CategoriasService } from '../../core/services/categorias.service';
import type { Categoria } from '../../core/models/categoria.model';
import { CategoriaDialog, type CategoriaDialogData, type CategoriaDialogResult } from './categoria-dialog';

@Component({
  selector: 'app-categorias',
  standalone: true,
  imports: [
    MatCardModule,
    MatButtonModule,
    MatChipsModule,
    MatTooltipModule,
    LucideCirclePlus,
    LucidePencil,
    LucideTrash2,
    LucideTags,
  ],
  templateUrl: './categorias.html',
  styleUrl: './categorias.scss',
})
export class Categorias {
  private readonly categoriasService = inject(CategoriasService);
  private readonly dialog = inject(MatDialog);

  readonly categorias = signal<Categoria[]>([]);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);

  constructor() {
    this.cargar();
  }

  cargar() {
    this.cargando.set(true);
    this.categoriasService.listarArbol().subscribe({
      next: (categorias) => {
        this.categorias.set(categorias);
        this.cargando.set(false);
      },
      error: () => this.cargando.set(false),
    });
  }

  private abrirDialog(data: CategoriaDialogData) {
    this.error.set(null);
    const ref = this.dialog.open<CategoriaDialog, CategoriaDialogData, CategoriaDialogResult>(
      CategoriaDialog,
      { width: '420px', data },
    );
    ref.afterClosed().subscribe((resultado) => {
      if (!resultado) return;
      this.guardar(data, resultado);
    });
  }

  private guardar(contexto: CategoriaDialogData, resultado: CategoriaDialogResult) {
    const peticion =
      contexto.modo === 'editar' && contexto.categoria
        ? this.categoriasService.actualizar(contexto.categoria.id, resultado)
        : this.categoriasService.crear({
            nombre: resultado.nombre,
            categoriaPadreId: contexto.categoriaPadre?.id,
          });

    peticion.subscribe({
      next: () => this.cargar(),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo guardar la categoría'),
    });
  }

  crearRaiz() {
    this.abrirDialog({ modo: 'crear-raiz' });
  }

  crearSub(categoriaPadre: Categoria) {
    this.abrirDialog({ modo: 'crear-sub', categoriaPadre });
  }

  editar(categoria: Categoria) {
    this.abrirDialog({ modo: 'editar', categoria });
  }

  eliminar(categoria: Categoria) {
    const tipo = categoria.categoriaPadreId ? 'subcategoría' : 'categoría';
    if (!confirm(`¿Eliminar la ${tipo} "${categoria.nombre}"?`)) return;
    this.error.set(null);
    this.categoriasService.eliminar(categoria.id).subscribe({
      next: () => this.cargar(),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo eliminar la categoría'),
    });
  }
}
