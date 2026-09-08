import { Component, EventEmitter, Output, inject, signal } from '@angular/core';
import { DecimalPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideCirclePlus, LucideTrash, LucideCheck, LucideRadio } from '@lucide/angular';
import { Subject, debounceTime, distinctUntilChanged, switchMap } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatTableModule } from '@angular/material/table';
import { ClientesService } from '../../../core/services/clientes.service';
import { DireccionesService } from '../../../core/services/direcciones.service';
import { ProductosService } from '../../../core/services/productos.service';
import { PedidosService } from '../../../core/services/pedidos.service';
import { LivesService } from '../../../core/services/lives.service';
import type { Cliente } from '../../../core/models/cliente.model';
import type { Direccion } from '../../../core/models/direccion.model';
import type { Producto } from '../../../core/models/producto.model';
import type { CanalVenta, CreatePedidoItemPayload, Pedido } from '../../../core/models/pedido.model';
import type { Live, PlataformaLive } from '../../../core/models/live.model';
import { Mapa, type UbicacionElegida } from '../../../shared/mapa/mapa';

const ETIQUETAS_PLATAFORMA_LIVE: Record<PlataformaLive, string> = {
  tiktok: 'TikTok',
  facebook: 'Facebook',
  instagram: 'Instagram',
  otro: 'Otro',
};

/** Canal de venta que corresponde a la plataforma del live en curso (el
 * enum de canal no distingue "facebook/instagram en vivo" de un mensaje
 * directo por esa misma red, asi que se usa el mismo valor para ambos). */
function canalSegunPlataforma(plataforma: PlataformaLive): CanalVenta {
  if (plataforma === 'tiktok') return 'live_tiktok';
  if (plataforma === 'facebook') return 'facebook';
  if (plataforma === 'instagram') return 'instagram';
  return 'otro';
}

interface ItemCarrito extends CreatePedidoItemPayload {
  nombreProducto: string;
}

/** Valor de direccionSeleccionadaId cuando el usuario elige escribir la
 * direccion a mano en vez de tomar una guardada del historial. */
const DIRECCION_MANUAL = '';

@Component({
  selector: 'app-pedidos-registro',
  standalone: true,
  imports: [
    FormsModule,
    DecimalPipe,
    DatePipe,
    LucideCirclePlus,
    LucideTrash,
    LucideCheck,
    LucideRadio,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatAutocompleteModule,
    MatTableModule,
    Mapa,
  ],
  templateUrl: './pedidos-registro.html',
  styleUrl: './pedidos-registro.scss',
})
export class PedidosRegistro {
  /** Emite el pedido recien creado, para que la vista contenedora refresque su lista. */
  @Output() readonly pedidoCreado = new EventEmitter<Pedido>();

  private readonly clientesService = inject(ClientesService);
  private readonly direccionesService = inject(DireccionesService);
  private readonly productosService = inject(ProductosService);
  private readonly pedidosService = inject(PedidosService);
  private readonly livesService = inject(LivesService);

  readonly ETIQUETAS_PLATAFORMA_LIVE = ETIQUETAS_PLATAFORMA_LIVE;
  readonly liveActivo = signal<Live | null>(null);

  private readonly busquedaCliente$ = new Subject<string>();

  readonly productos = signal<Producto[]>([]);
  readonly sugerenciasCliente = signal<Cliente[]>([]);
  readonly items = signal<ItemCarrito[]>([]);
  readonly enviando = signal(false);
  readonly mensaje = signal<string | null>(null);
  readonly error = signal<string | null>(null);

  readonly columnasItems = ['producto', 'cantidad', 'precio', 'subtotal', 'acciones'];

  readonly DIRECCION_MANUAL = DIRECCION_MANUAL;

  // --- datos del cliente (autocompletado) ---
  clienteId: string | null = null;
  clienteNombre = '';
  clienteTelefono = '';
  clienteZona = '';
  clienteDireccion = '';

  // --- direccion de entrega ---
  readonly direccionesCliente = signal<Direccion[]>([]);
  direccionSeleccionadaId: string = DIRECCION_MANUAL;
  readonly mostrarMapaUbicacion = signal(false);
  nuevaLat: number | null = null;
  nuevaLng: number | null = null;

  canal: CanalVenta = 'live_tiktok';
  descuento = 0;
  costoEnvio = 0;

  // --- item en construccion ---
  productoSeleccionadoId = '';
  cantidad = 1;
  precioUnitario = 0;

  constructor() {
    this.productosService.listar({ disponibleParaVenta: true }).subscribe((p) => this.productos.set(p));
    // Mientras haya un live en curso, el canal se autocompleta segun su
    // plataforma (no tiene sentido volver a preguntarlo si ya se definio
    // al planear el live); el campo se deja editable por si un pedido
    // puntual entro por otro canal durante la transmision.
    this.livesService.obtenerActivo().subscribe((live) => {
      this.liveActivo.set(live);
      if (live) this.canal = canalSegunPlataforma(live.plataforma);
    });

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
    this.direccionesCliente.set([]);
    this.direccionSeleccionadaId = DIRECCION_MANUAL;
    if (texto.trim().length >= 2) this.busquedaCliente$.next(texto);
    else this.sugerenciasCliente.set([]);
  }

  seleccionarCliente(cliente: Cliente) {
    this.clienteId = cliente.id;
    this.clienteNombre = cliente.nombre;
    this.clienteTelefono = cliente.telefono ?? '';
    this.clienteZona = '';
    this.clienteDireccion = '';
    this.sugerenciasCliente.set([]);
    this.mostrarMapaUbicacion.set(false);

    // Direcciones guardadas del cliente: si tiene alguna, se preselecciona
    // la predeterminada (o la primera) en vez de pedir escribirla de nuevo.
    this.direccionesService.listar(cliente.id).subscribe((direcciones) => {
      this.direccionesCliente.set(direcciones);
      const predeterminada = direcciones.find((d) => d.predeterminada);
      this.direccionSeleccionadaId = predeterminada?.id ?? direcciones[0]?.id ?? DIRECCION_MANUAL;
    });
  }

  direccionElegida(): Direccion | null {
    if (this.direccionSeleccionadaId === DIRECCION_MANUAL) return null;
    return this.direccionesCliente().find((d) => d.id === this.direccionSeleccionadaId) ?? null;
  }

  onUbicacionElegida(ubicacion: UbicacionElegida) {
    this.nuevaLat = ubicacion.lat;
    this.nuevaLng = ubicacion.lng;
    if (ubicacion.direccion && !this.clienteDireccion.trim()) {
      this.clienteDireccion = ubicacion.direccion;
    }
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

    const direccionGuardada = this.direccionElegida();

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
              lat: this.nuevaLat ?? undefined,
              lng: this.nuevaLng ?? undefined,
            },
        canal: this.canal,
        items: this.items().map(({ productoId, cantidad, precioUnitarioVendido }) => ({
          productoId,
          cantidad,
          precioUnitarioVendido,
        })),
        descuento: this.descuento || undefined,
        costoEnvio: this.costoEnvio || undefined,
        // Cliente existente con direccion guardada elegida: se manda su id
        // y el backend toma su snapshot (texto + lat/lng). Si es cliente
        // nuevo o se eligio escribir a mano, se manda solo el texto.
        direccionId: direccionGuardada?.id,
        direccionEntrega: direccionGuardada ? undefined : this.clienteDireccion || undefined,
        zonaEntrega: direccionGuardada ? undefined : this.clienteZona || undefined,
      })
      .subscribe({
        next: (pedido) => {
          this.enviando.set(false);
          // Si se sumo a una cuenta ya abierta del cliente en este live, se
          // dice explicitamente: consolidar en silencio haria pensar que no
          // se registro la venta o que se perdio un pedido.
          this.mensaje.set(
            pedido.consolidado
              ? `Agregado a la cuenta abierta de ${pedido.cliente?.nombre ?? 'el cliente'} en este live (pedido #${pedido.numero}).`
              : `Pedido #${pedido.numero} registrado correctamente.`,
          );
          this.pedidoCreado.emit(pedido);
          this.items.set([]);
          this.clienteId = null;
          this.clienteNombre = '';
          this.clienteTelefono = '';
          this.clienteZona = '';
          this.clienteDireccion = '';
          this.direccionesCliente.set([]);
          this.direccionSeleccionadaId = DIRECCION_MANUAL;
          this.mostrarMapaUbicacion.set(false);
          this.nuevaLat = null;
          this.nuevaLng = null;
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
