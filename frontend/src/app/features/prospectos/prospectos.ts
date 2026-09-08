import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import {
  LucideCirclePlus,
  LucidePencil,
  LucideTrash2,
  LucideTrendingUp,
  LucideSearch,
} from '@lucide/angular';
import { ProspectosService } from '../../core/services/prospectos.service';
import { ProveedoresService } from '../../core/services/proveedores.service';
import { CategoriasService } from '../../core/services/categorias.service';
import { EstadosProductoService } from '../../core/services/estados-producto.service';
import type { Proveedor } from '../../core/models/proveedor.model';
import type { Categoria } from '../../core/models/categoria.model';
import type { EstadoProducto } from '../../core/models/estado-producto.model';
import {
  ETIQUETAS_ESTADO_PROSPECTO,
  ETIQUETAS_FUENTE,
  TRANSICIONES_PROSPECTO,
  type EstadoProspecto,
  type Prospecto,
} from '../../core/models/prospecto.model';
import { ProspectoDialog, type ProspectoDialogData } from './prospecto-dialog';
import { ImportarDialog, type ImportarDialogResult } from './importar-dialog';
import { ComprarDialog, type ComprarDialogData, type ComprarDialogResult } from './comprar-dialog';

/** Categorias aplanadas para el selector al comprar (raiz y subcategorias). */
function aplanarCategorias(categorias: Categoria[]): { id: string; etiqueta: string }[] {
  const salida: { id: string; etiqueta: string }[] = [];
  for (const c of categorias) {
    salida.push({ id: c.id, etiqueta: c.nombre });
    for (const hija of c.subcategorias ?? []) {
      salida.push({ id: hija.id, etiqueta: `— ${hija.nombre}` });
    }
  }
  return salida;
}

@Component({
  selector: 'app-prospectos',
  standalone: true,
  imports: [
    DecimalPipe,
    MatCardModule,
    MatButtonModule,
    MatChipsModule,
    MatTooltipModule,
    LucideCirclePlus,
    LucidePencil,
    LucideTrash2,
    LucideTrendingUp,
    LucideSearch,
  ],
  templateUrl: './prospectos.html',
  styleUrl: './prospectos.scss',
})
export class Prospectos {
  private readonly prospectosService = inject(ProspectosService);
  private readonly proveedoresService = inject(ProveedoresService);
  private readonly categoriasService = inject(CategoriasService);
  private readonly estadosService = inject(EstadosProductoService);
  private readonly dialog = inject(MatDialog);

  readonly prospectos = signal<Prospecto[]>([]);
  readonly proveedores = signal<Proveedor[]>([]);
  readonly categorias = signal<Categoria[]>([]);
  readonly estadosProducto = signal<EstadoProducto[]>([]);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  readonly mensaje = signal<string | null>(null);
  readonly filtroEstado = signal<EstadoProspecto | ''>('');

  readonly ETIQUETAS_ESTADO = ETIQUETAS_ESTADO_PROSPECTO;
  readonly ETIQUETAS_FUENTE = ETIQUETAS_FUENTE;
  readonly estados = Object.keys(ETIQUETAS_ESTADO_PROSPECTO) as EstadoProspecto[];

  readonly filtrados = computed(() => {
    const estado = this.filtroEstado();
    const lista = estado ? this.prospectos().filter((p) => p.estado === estado) : this.prospectos();
    // Lo mas accionable primero: los que mas subieron de posicion, y
    // despues los mejor rankeados.
    return [...lista].sort((a, b) => {
      const ca = a.cambioRanking ?? -Infinity;
      const cb = b.cambioRanking ?? -Infinity;
      if (ca !== cb) return cb - ca;
      return (a.rankingPopularidad ?? Infinity) - (b.rankingPopularidad ?? Infinity);
    });
  });

  readonly conteoPorEstado = computed(() => {
    const mapa = new Map<EstadoProspecto, number>();
    for (const p of this.prospectos()) mapa.set(p.estado, (mapa.get(p.estado) ?? 0) + 1);
    return mapa;
  });

  constructor() {
    this.cargar();
    this.proveedoresService.listar().subscribe((p) => this.proveedores.set(p));
    this.categoriasService.listarArbol().subscribe((c) => this.categorias.set(c));
    this.estadosService.listar().subscribe((e) => this.estadosProducto.set(e));
  }

  cargar() {
    this.cargando.set(true);
    this.prospectosService.listar().subscribe({
      next: (prospectos) => {
        this.prospectos.set(prospectos);
        this.cargando.set(false);
      },
      error: () => this.cargando.set(false),
    });
  }

  siguientesEstados(prospecto: Prospecto): EstadoProspecto[] {
    return TRANSICIONES_PROSPECTO[prospecto.estado];
  }

  badgeEstado(estado: EstadoProspecto): 'good' | 'warn' | 'bad' | 'muted' {
    if (estado === 'comprado') return 'good';
    if (estado === 'aprobado') return 'warn';
    if (estado === 'descartado') return 'bad';
    return 'muted';
  }

  nuevo() {
    this.abrirDialog();
  }

  editar(prospecto: Prospecto) {
    this.abrirDialog(prospecto);
  }

  private abrirDialog(prospecto?: Prospecto) {
    this.error.set(null);
    const ref = this.dialog.open<ProspectoDialog, ProspectoDialogData>(ProspectoDialog, {
      width: '720px',
      data: { prospecto, proveedores: this.proveedores() },
    });
    ref.afterClosed().subscribe((resultado) => {
      if (!resultado) return;
      const peticion = prospecto
        ? this.prospectosService.actualizar(prospecto.id, resultado)
        : this.prospectosService.crear(resultado);
      peticion.subscribe({
        next: () => this.cargar(),
        error: (err) => this.error.set(err?.error?.message ?? 'No se pudo guardar el prospecto'),
      });
    });
  }

  importar() {
    this.error.set(null);
    this.mensaje.set(null);
    const ref = this.dialog.open<ImportarDialog, void, ImportarDialogResult>(ImportarDialog, {
      width: '820px',
    });
    ref.afterClosed().subscribe((resultado) => {
      if (!resultado || resultado.filas.length === 0) return;
      this.prospectosService
        .importar({
          fuente: 'merchant_center',
          fuenteDetalle: resultado.fuenteDetalle,
          filas: resultado.filas,
        })
        .subscribe({
          next: (r) => {
            this.mensaje.set(
              `Importados: ${r.creados} nuevos, ${r.actualizados} actualizados` +
                (r.omitidos ? `, ${r.omitidos} omitidos (ya comprados o descartados)` : ''),
            );
            this.cargar();
          },
          error: (err) => this.error.set(err?.error?.message ?? 'No se pudo importar el reporte'),
        });
    });
  }

  cambiarEstado(prospecto: Prospecto, estado: EstadoProspecto) {
    this.error.set(null);
    const motivo =
      estado === 'descartado'
        ? (prompt('¿Por qué lo descartas? (para no volver a evaluarlo desde cero)') ?? undefined)
        : undefined;
    this.prospectosService.cambiarEstado(prospecto.id, estado, motivo).subscribe({
      next: () => this.cargar(),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo cambiar el estado'),
    });
  }

  comprar(prospecto: Prospecto) {
    this.error.set(null);
    const ref = this.dialog.open<ComprarDialog, ComprarDialogData, ComprarDialogResult>(
      ComprarDialog,
      {
        width: '620px',
        data: {
          prospecto,
          categorias: aplanarCategorias(this.categorias()),
          estados: this.estadosProducto(),
        },
      },
    );
    ref.afterClosed().subscribe((resultado) => {
      if (!resultado) return;
      this.prospectosService.comprar(prospecto.id, resultado).subscribe({
        next: () => {
          this.mensaje.set(`"${prospecto.nombre}" ya está en tu catálogo de productos.`);
          this.cargar();
        },
        error: (err) => this.error.set(err?.error?.message ?? 'No se pudo dar de alta el producto'),
      });
    });
  }

  eliminar(prospecto: Prospecto) {
    if (!confirm(`¿Eliminar el prospecto "${prospecto.nombre}"?`)) return;
    this.prospectosService.eliminar(prospecto.id).subscribe({
      next: () => this.cargar(),
      error: (err) => this.error.set(err?.error?.message ?? 'No se pudo eliminar'),
    });
  }
}
