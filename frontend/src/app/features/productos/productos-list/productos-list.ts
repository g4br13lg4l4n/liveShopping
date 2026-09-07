import { Component, inject, signal, computed } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { LucideCirclePlus, LucideX } from '@lucide/angular';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatTableModule } from '@angular/material/table';
import { MatChipsModule } from '@angular/material/chips';
import { ProductosService } from '../../../core/services/productos.service';
import { CategoriasService } from '../../../core/services/categorias.service';
import type { Producto } from '../../../core/models/producto.model';
import type { Categoria } from '../../../core/models/categoria.model';
import { calcularPrecioSugerido, calcularMargen, clasificarMargen, ETIQUETAS_MARGEN } from '../../../shared/pricing.util';

/** Categoria u subcategoria "aplanada" para pintar un solo <mat-select>, con
 * la sangria/etiqueta que indica si es raiz o subcategoria. */
interface CategoriaOpcion {
  id: string;
  etiqueta: string;
  esSubcategoria: boolean;
}

function aplanarCategorias(categorias: Categoria[]): CategoriaOpcion[] {
  const opciones: CategoriaOpcion[] = [];
  for (const c of categorias) {
    opciones.push({ id: c.id, etiqueta: c.nombre, esSubcategoria: false });
    for (const s of c.subcategorias ?? []) {
      opciones.push({ id: s.id, etiqueta: s.nombre, esSubcategoria: true });
    }
  }
  return opciones;
}

@Component({
  selector: 'app-productos-list',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    DecimalPipe,
    LucideCirclePlus,
    LucideX,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatTableModule,
    MatChipsModule,
  ],
  templateUrl: './productos-list.html',
  styleUrl: './productos-list.scss',
})
export class ProductosList {
  private readonly productosService = inject(ProductosService);
  private readonly categoriasService = inject(CategoriasService);
  private readonly fb = inject(FormBuilder);

  readonly productos = signal<Producto[]>([]);
  readonly categorias = signal<Categoria[]>([]);
  readonly categoriaOpciones = computed(() => aplanarCategorias(this.categorias()));
  readonly mostrarForm = signal(false);
  readonly guardando = signal(false);
  readonly error = signal<string | null>(null);

  // Filtro de la tabla por categoria/subcategoria: filtrar por una categoria
  // raiz tambien incluye sus subcategorias (lo resuelve el backend).
  readonly filtroCategoriaId = signal<string | null>(null);

  readonly displayedColumns = ['sku', 'nombre', 'categoria', 'precio', 'stock', 'estado'];

  readonly form = this.fb.nonNullable.group({
    sku: ['', Validators.required],
    nombre: ['', Validators.required],
    categoriaId: [''],
    temporada: [''],
    costoUnitario: [0, [Validators.required, Validators.min(0)]],
    empaque: [0, Validators.min(0)],
    envio: [0, Validators.min(0)],
    comisionPct: [0, [Validators.min(0), Validators.max(1)]],
    descuentoEsperadoPct: [0, [Validators.min(0), Validators.max(1)]],
    mermaPct: [0, [Validators.min(0), Validators.max(1)]],
    margenObjetivoPct: [0.5, [Validators.min(0), Validators.max(1)]],
    stockDisponible: [0, [Validators.required, Validators.min(0)]],
    proveedor: [''],
  });

  /** Precio sugerido y clasificacion de margen, recalculados en vivo mientras se escribe. */
  readonly sugerencia = computed(() => {
    const v = this.form.getRawValue();
    const precio = calcularPrecioSugerido(
      {
        costoUnitario: Number(v.costoUnitario) || 0,
        empaque: Number(v.empaque) || 0,
        envio: Number(v.envio) || 0,
        comisionPct: Number(v.comisionPct) || 0,
        descuentoEsperadoPct: Number(v.descuentoEsperadoPct) || 0,
        mermaPct: Number(v.mermaPct) || 0,
      },
      Number(v.margenObjetivoPct) || 0,
    );
    if (precio === null) return null;
    const { margenPct } = calcularMargen(precio, {
      costoUnitario: Number(v.costoUnitario) || 0,
      empaque: Number(v.empaque) || 0,
      envio: Number(v.envio) || 0,
      comisionPct: Number(v.comisionPct) || 0,
      descuentoEsperadoPct: Number(v.descuentoEsperadoPct) || 0,
      mermaPct: Number(v.mermaPct) || 0,
    });
    const nivel = clasificarMargen(margenPct);
    return { precio, margenPct, etiqueta: ETIQUETAS_MARGEN[nivel], nivel };
  });

  constructor() {
    this.cargar();
    this.cargarCategorias();
  }

  cargar() {
    const categoriaId = this.filtroCategoriaId();
    this.productosService
      .listar(categoriaId ? { categoriaId } : undefined)
      .subscribe((productos) => this.productos.set(productos));
  }

  cargarCategorias() {
    this.categoriasService.listarArbol().subscribe((categorias) => this.categorias.set(categorias));
  }

  filtrarPorCategoria(categoriaId: string | null) {
    this.filtroCategoriaId.set(categoriaId);
    this.cargar();
  }

  toggleForm() {
    this.mostrarForm.update((v) => !v);
    this.error.set(null);
  }

  estadoChipClass(estado: string): string {
    if (estado === 'activo') return 'good';
    if (estado === 'agotado') return 'bad';
    return 'muted';
  }

  guardar() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.guardando.set(true);
    this.error.set(null);

    const v = this.form.getRawValue();
    const payload = {
      ...v,
      categoriaId: v.categoriaId || undefined,
      // El backend guarda estos campos como numeric (llegan/salen como string).
      costoUnitario: String(v.costoUnitario),
      empaque: String(v.empaque),
      envio: String(v.envio),
      comisionPct: String(v.comisionPct),
      descuentoEsperadoPct: String(v.descuentoEsperadoPct),
      mermaPct: String(v.mermaPct),
      margenObjetivoPct: String(v.margenObjetivoPct),
    };

    this.productosService.crear(payload).subscribe({
      next: () => {
        this.guardando.set(false);
        this.mostrarForm.set(false);
        this.form.reset({ categoriaId: '', costoUnitario: 0, empaque: 0, envio: 0, comisionPct: 0, descuentoEsperadoPct: 0, mermaPct: 0, margenObjetivoPct: 0.5, stockDisponible: 0 });
        this.cargar();
      },
      error: (err) => {
        this.guardando.set(false);
        this.error.set(err?.error?.message ?? 'No se pudo guardar el producto');
      },
    });
  }
}
