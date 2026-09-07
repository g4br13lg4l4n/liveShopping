import { Component, inject, signal } from '@angular/core';
import { DecimalPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideSearch, LucideX, LucideCirclePlus, LucidePencil, LucideTrash2, LucideStar } from '@lucide/angular';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatChipsModule } from '@angular/material/chips';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { ClientesService, type HistorialCliente } from '../../../core/services/clientes.service';
import { DireccionesService } from '../../../core/services/direcciones.service';
import type { Cliente } from '../../../core/models/cliente.model';
import type { Direccion } from '../../../core/models/direccion.model';
import { Mapa, type PuntoMapa } from '../../../shared/mapa/mapa';
import { DireccionDialog, type DireccionDialogData, type DireccionDialogResult } from '../direccion-dialog';

@Component({
  selector: 'app-clientes-list',
  standalone: true,
  imports: [
    FormsModule,
    DecimalPipe,
    DatePipe,
    LucideSearch,
    LucideX,
    LucideCirclePlus,
    LucidePencil,
    LucideTrash2,
    LucideStar,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatCardModule,
    MatTableModule,
    MatChipsModule,
    MatTooltipModule,
    Mapa,
  ],
  templateUrl: './clientes-list.html',
  styleUrl: './clientes-list.scss',
})
export class ClientesList {
  private readonly clientesService = inject(ClientesService);
  private readonly direccionesService = inject(DireccionesService);
  private readonly dialog = inject(MatDialog);

  readonly clientes = signal<Cliente[]>([]);
  readonly filtro = signal('');
  readonly seleccionadoId = signal<string | null>(null);
  readonly historial = signal<HistorialCliente | null>(null);
  readonly cargandoHistorial = signal(false);
  readonly errorDireccion = signal<string | null>(null);

  readonly displayedColumns = ['nombre', 'telefono', 'direccion'];
  readonly columnasPedidos = ['numero', 'fecha', 'canal', 'estado'];

  constructor() {
    this.cargar();
  }

  cargar() {
    this.clientesService.listar().subscribe((clientes) => this.clientes.set(clientes));
  }

  buscar(texto: string) {
    this.filtro.set(texto);
    if (!texto || texto.trim().length < 2) {
      this.cargar();
      return;
    }
    this.clientesService.buscar(texto).subscribe((clientes) => this.clientes.set(clientes));
  }

  /** Direccion predeterminada de un cliente, para mostrarla en la tabla sin abrir el detalle. */
  direccionPrincipal(cliente: Cliente): Direccion | null {
    return cliente.direcciones?.find((d) => d.predeterminada) ?? cliente.direcciones?.[0] ?? null;
  }

  /** Puntos con coordenadas del cliente seleccionado, para el mapa de su ficha. */
  puntosDireccionesCliente(): PuntoMapa[] {
    const direcciones = this.historial()?.cliente.direcciones ?? [];
    return direcciones
      .filter((d) => d.lat != null && d.lng != null)
      .map((d) => ({ id: d.id, lat: Number(d.lat), lng: Number(d.lng), etiqueta: d.etiqueta, activo: d.predeterminada }));
  }

  seleccionar(cliente: Cliente) {
    this.seleccionadoId.set(cliente.id);
    this.historial.set(null);
    this.errorDireccion.set(null);
    this.cargandoHistorial.set(true);
    this.clientesService.historial(cliente.id).subscribe({
      next: (h) => {
        this.historial.set(h);
        this.cargandoHistorial.set(false);
      },
      error: () => this.cargandoHistorial.set(false),
    });
  }

  private refrescarHistorial() {
    const id = this.seleccionadoId();
    if (!id) return;
    this.clientesService.historial(id).subscribe((h) => this.historial.set(h));
  }

  cerrarDetalle() {
    this.seleccionadoId.set(null);
    this.historial.set(null);
  }

  chipEstadoPedido(estado: string): string {
    if (estado === 'cancelado') return 'bad';
    if (estado === 'entregado') return 'good';
    return 'muted';
  }

  agregarDireccion() {
    this.abrirDireccionDialog({});
  }

  editarDireccion(direccion: Direccion) {
    this.abrirDireccionDialog({ direccion });
  }

  private abrirDireccionDialog(data: DireccionDialogData) {
    this.errorDireccion.set(null);
    const ref = this.dialog.open<DireccionDialog, DireccionDialogData, DireccionDialogResult>(DireccionDialog, {
      width: '460px',
      data,
    });
    ref.afterClosed().subscribe((resultado) => {
      if (!resultado) return;
      const clienteId = this.seleccionadoId();
      if (!clienteId) return;
      const peticion = data.direccion
        ? this.direccionesService.actualizar(clienteId, data.direccion.id, resultado)
        : this.direccionesService.crear(clienteId, resultado);
      peticion.subscribe({
        next: () => this.refrescarHistorial(),
        error: (err) => this.errorDireccion.set(err?.error?.message ?? 'No se pudo guardar la direccion'),
      });
    });
  }

  marcarPredeterminada(direccion: Direccion) {
    const clienteId = this.seleccionadoId();
    if (!clienteId || direccion.predeterminada) return;
    this.direccionesService.actualizar(clienteId, direccion.id, { predeterminada: true }).subscribe({
      next: () => this.refrescarHistorial(),
      error: (err) => this.errorDireccion.set(err?.error?.message ?? 'No se pudo actualizar la direccion'),
    });
  }

  eliminarDireccion(direccion: Direccion) {
    const clienteId = this.seleccionadoId();
    if (!clienteId) return;
    if (!confirm(`¿Eliminar la direccion "${direccion.etiqueta}"?`)) return;
    this.direccionesService.eliminar(clienteId, direccion.id).subscribe({
      next: () => this.refrescarHistorial(),
      error: (err) => this.errorDireccion.set(err?.error?.message ?? 'No se pudo eliminar la direccion'),
    });
  }
}
