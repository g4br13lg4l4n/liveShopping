import { Component, inject, signal, computed } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DecimalPipe } from '@angular/common';
import { LucideCirclePlus, LucidePencil, LucideX } from '@lucide/angular';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatTableModule } from '@angular/material/table';
import { MatChipsModule } from '@angular/material/chips';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ProductosService } from '../../../core/services/productos.service';
import { CategoriasService } from '../../../core/services/categorias.service';
import { EstadosProductoService } from '../../../core/services/estados-producto.service';
import { ProveedoresService } from '../../../core/services/proveedores.service';
import type { Producto } from '../../../core/models/producto.model';
import type { Categoria } from '../../../core/models/categoria.model';
import type { EstadoProducto } from '../../../core/models/estado-producto.model';
import type { Proveedor } from '../../../core/models/proveedor.model';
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

const VALORES_INICIALES_FORM = {
  categoriaId: '',
  estadoId: '',
  costoUnitario: 0,
  empaque: 0,
  envio: 0,
  comisionPct: 0,
  descuentoEsperadoPct: 0,
  mermaPct: 0,
  margenObjetivoPct: 0.5,
  stockDisponible: 0,
};

@Component({
  selector: 'app-productos-list',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    DecimalPipe,
    LucideCirclePlus,
    LucidePencil,
    LucideX,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatTableModule,
    MatChipsModule,
    MatTooltipModule,
  ],
  templateUrl: './productos-list.html',
  styleUrl: './productos-list.scss',
})
export class ProductosList {
  private readonly productosService = inject(ProductosService);
  private readonly categoriasService = inject(CategoriasService);
  private readonly estadosProductoService = inject(EstadosProductoService);
  private readonly proveedoresService = inject(ProveedoresService);
  private readonly fb = inject(FormBuilder);

  readonly productos = signal<Producto[]>([]);
  readonly categorias = signal<Categoria[]>([]);
  readonly categoriaOpciones = computed(() => aplanarCategorias(this.categorias()));
  readonly estados = signal<EstadoProducto[]>([]);
  readonly proveedores = signal<Proveedor[]>([]);
  readonly mostrarForm = signal(false);
  readonly editandoId = signal<string | null>(null);
  readonly guardando = signal(false);
  readonly error = signal<string | null>(null);

  // Filtro de la tabla por categoria/subcategoria: filtrar por una categoria
  // raiz tambien incluye sus subcategorias (lo resuelve el backend).
  readonly filtroCategoriaId = signal<string | null>(null);

  readonly displayedColumns = ['sku', 'nombre', 'categoria', 'precio', 'stock', 'estado', 'acciones'];

  readonly form = this.fb.nonNullable.group({
    sku: ['', Validators.required],
    nombre: ['', Validators.required],
    categoriaId: [''],
    estadoId: [''],
    temporada: [''],
    costoUnitario: [0, [Validators.required, Validators.min(0)]],
    empaque: [0, Validators.min(0)],
    envio: [0, Validators.min(0)],
    comisionPct: [0, [Validators.min(0), Validators.max(1)]],
    descuentoEsperadoPct: [0, [Validators.min(0), Validators.max(1)]],
    mermaPct: [0, [Validators.min(0), Validators.max(1)]],
    margenObjetivoPct: [0.5, [Validators.min(0), Validators.max(1)]],
    stockDisponible: [0, [Validators.required, Validators.min(0)]],
    proveedorId: [''],
  });

  /**
   * Los formularios reactivos NO son signals: un computed que solo lea
   * form.getRawValue() se evalua una sola vez (la primera que lo lee el
   * template) y se queda pegado ahi por mas que el usuario siga
   * escribiendo. Por eso, al dar de alta un producto, la sugerencia se
   * quedaba en "$0.00 — margen 0%": eran los valores del formulario
   * vacio. Este signal es la dependencia que hace que se recalcule con
   * cada cambio del formulario.
   */
  private readonly valoresForm = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });

  /** Precio sugerido y clasificacion de margen, recalculados en vivo mientras se escribe. */
  readonly sugerencia = computed(() => {
    // Se lee el signal (no su contenido) solo para que este computed
    // dependa de el; los valores se toman de getRawValue(), que incluye
    // tambien los controles deshabilitados.
    this.valoresForm();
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
    this.cargarEstados();
    this.cargarProveedores();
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

  cargarEstados() {
    this.estadosProductoService.listar().subscribe((estados) => this.estados.set(estados));
  }

  cargarProveedores() {
    this.proveedoresService.listar().subscribe((proveedores) => this.proveedores.set(proveedores));
  }

  filtrarPorCategoria(categoriaId: string | null) {
    this.filtroCategoriaId.set(categoriaId);
    this.cargar();
  }

  toggleForm() {
    if (this.mostrarForm()) {
      this.mostrarForm.set(false);
      this.editandoId.set(null);
      return;
    }
    this.editandoId.set(null);
    this.form.reset(VALORES_INICIALES_FORM);
    this.error.set(null);
    this.mostrarForm.set(true);
  }

  editar(producto: Producto) {
    this.editandoId.set(producto.id);
    this.form.reset({
      sku: producto.sku,
      nombre: producto.nombre,
      categoriaId: producto.categoriaId ?? '',
      estadoId: producto.estadoId,
      temporada: producto.temporada ?? '',
      costoUnitario: Number(producto.costoUnitario),
      empaque: Number(producto.empaque),
      envio: Number(producto.envio),
      comisionPct: Number(producto.comisionPct),
      descuentoEsperadoPct: Number(producto.descuentoEsperadoPct),
      mermaPct: Number(producto.mermaPct),
      margenObjetivoPct: Number(producto.margenObjetivoPct),
      stockDisponible: producto.stockDisponible,
      proveedorId: producto.proveedorId ?? '',
    });
    this.error.set(null);
    this.mostrarForm.set(true);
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
      estadoId: v.estadoId || undefined,
      // El backend valida proveedorId como UUID opcional: la cadena vacia
      // del <select> "sin proveedor" tiene que viajar como undefined.
      proveedorId: v.proveedorId || undefined,
      // El backend guarda estos campos como numeric (llegan/salen como string).
      costoUnitario: String(v.costoUnitario),
      empaque: String(v.empaque),
      envio: String(v.envio),
      comisionPct: String(v.comisionPct),
      descuentoEsperadoPct: String(v.descuentoEsperadoPct),
      mermaPct: String(v.mermaPct),
      margenObjetivoPct: String(v.margenObjetivoPct),
    };

    const editandoId = this.editandoId();
    const peticion = editandoId
      ? this.productosService.actualizar(editandoId, payload)
      : this.productosService.crear(payload);

    peticion.subscribe({
      next: () => {
        this.guardando.set(false);
        this.mostrarForm.set(false);
        this.editandoId.set(null);
        this.form.reset(VALORES_INICIALES_FORM);
        this.cargar();
      },
      error: (err) => {
        this.guardando.set(false);
        this.error.set(err?.error?.message ?? 'No se pudo guardar el producto');
      },
    });
  }
}
