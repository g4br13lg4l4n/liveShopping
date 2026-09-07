import { Component, EventEmitter, Output, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideCirclePlus, LucideTrash, LucideCheck } from '@lucide/angular';
import { Subject, debounceTime, distinctUntilChanged, switchMap } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatTableModule } from '@angular/material/table';
import { ClientesService } from '../../../core/services/clientes.service';
import { ProductosService } from '../../../core/services/productos.service';
import { PedidosService } from '../../../core/services/pedidos.service';
import type { Cliente } from '../../../core/models/cliente.model';
import type { Producto } from '../../../core/models/producto.model';
import type { CanalVenta, CreatePedidoItemPayload, Pedido } from '../../../core/models/pedido.model';

interface ItemCarrito extends CreatePedidoItemPayload {
  nombreProducto: string;
}

@Component({
  selector: 'app-pedidos-registro',
  standalone: true,
  imports: [
    FormsModule,
    DecimalPipe,
    LucideCirclePlus,
    LucideTrash,
    LucideCheck,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatAutocompleteModule,
    MatTableModule,
  ],
  templateUrl: './pedidos-registro.html',
  styleUrl: './pedidos-registro.scss',
})
export class PedidosRegistro {
  /** Emite el pedido recien creado, para que la vista contenedora refresque su lista. */
  @Output() readonly pedidoCreado = new EventEmitter<Pedido>();

  private readonly clientesService = inject(ClientesService);
  private readonly productosService = inject(ProductosService);
  private readonly pedidosService = inject(PedidosService);

  private readonly busquedaCliente$ = new Subject<string>();

  readonly productos = signal<Producto[]>([]);
  readonly sugerenciasCliente = signal<Cliente[]>([]);
  readonly items = signal<ItemCarrito[]>([]);
  readonly enviando = signal(false);
  readonly mensaje = signal<string | null>(null);
  readonly error = signal<string | null>(null);

  readonly columnasItems = ['producto', 'cantidad', 'precio', 'subtotal', 'acciones'];

  // --- datos del cliente (autocompletado) ---
  clienteId: string | null = null;
  clienteNombre = '';
  clienteTelefono = '';
  clienteZona = '';
  clienteDireccion = '';

  canal: CanalVenta = 'live_tiktok';
  descuento = 0;
  costoEnvio = 0;

  // --- item en construccion ---
  productoSeleccionadoId = '';
  cantidad = 1;
  precioUnitario = 0;

  constructor() {
    this.productosService.listar({ disponibleParaVenta: true }).subscribe((p) => this.productos.set(p));

    this.busquedaCliente$
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        switchMap((texto) => this.clientesService.buscar(texto)),
      )
      .subscribe((resultados) => this.sugerenciasCliente.set(resultados));
  }

  onBuscarCliente(texto: string) {
    this.clienteNombre = texto;
    this.clienteId = null; // si edita el nombre, deja de referirse al cliente ya elegido
    if (texto.trim().length >= 2) this.busquedaCliente$.next(texto);
    else this.sugerenciasCliente.set([]);
  }

  seleccionarCliente(cliente: Cliente) {
    this.clienteId = cliente.id;
    this.clienteNombre = cliente.nombre;
    this.clienteTelefono = cliente.telefono ?? '';
    this.clienteZona = cliente.zona ?? '';
    this.clienteDireccion = cliente.direccion ?? '';
    this.sugerenciasCliente.set([]);
  }

  onProductoSeleccionado() {
    const producto = this.productos().find((p) => p.id === this.productoSeleccionadoId);
    this.precioUnitario = producto?.precioSugerido ? Number(producto.precioSugerido) : 0;
  }

  agregarItem() {
    const producto = this.productos().find((p) => p.id === this.productoSeleccionadoId);
    if (!producto || this.cantidad < 1 || this.precioUnitario < 0) return;

    this.items.update((items) => [
      ...items,
      {
        productoId: producto.id,
        nombreProducto: producto.nombre,
        cantidad: this.cantidad,
        precioUnitarioVendido: this.precioUnitario,
      },
    ]);

    this.productoSeleccionadoId = '';
    this.cantidad = 1;
    this.precioUnitario = 0;
  }

  quitarItem(index: number) {
    this.items.update((items) => items.filter((_, i) => i !== index));
  }

  totalCarrito(): number {
    return this.items().reduce((acc, i) => acc + i.cantidad * i.precioUnitarioVendido, 0) - this.descuento + this.costoEnvio;
  }

  registrarPedido() {
    this.error.set(null);
    this.mensaje.set(null);

    if (!this.clienteNombre.trim()) {
      this.error.set('Captura el nombre del cliente');
      return;
    }
    if (this.items().length === 0) {
      this.error.set('Agrega al menos un producto al pedido');
      return;
    }

    this.enviando.set(true);

    this.pedidosService
      .crear({
        clienteId: this.clienteId ?? undefined,
        cliente: this.clienteId
          ? undefined
          : {
              nombre: this.clienteNombre.trim(),
              telefono: this.clienteTelefono || undefined,
              zona: this.clienteZona || undefined,
              direccion: this.clienteDireccion || undefined,
            },
        canal: this.canal,
        items: this.items().map(({ productoId, cantidad, precioUnitarioVendido }) => ({
          productoId,
          cantidad,
          precioUnitarioVendido,
        })),
        descuento: this.descuento || undefined,
        costoEnvio: this.costoEnvio || undefined,
        direccionEntrega: this.clienteDireccion || undefined,
        zonaEntrega: this.clienteZona || undefined,
      })
      .subscribe({
        next: (pedido) => {
          this.enviando.set(false);
          this.mensaje.set(`Pedido #${pedido.numero} registrado correctamente.`);
          this.pedidoCreado.emit(pedido);
          this.items.set([]);
          this.clienteId = null;
          this.clienteNombre = '';
          this.clienteTelefono = '';
          this.clienteZona = '';
          this.clienteDireccion = '';
          this.descuento = 0;
          this.costoEnvio = 0;
        },
        error: (err) => {
          this.enviando.set(false);
          this.error.set(err?.error?.message ?? 'No se pudo registrar el pedido');
        },
      });
  }
}
