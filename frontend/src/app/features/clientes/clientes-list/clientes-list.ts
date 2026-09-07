import { Component, inject, signal } from '@angular/core';
import { DecimalPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideSearch, LucideX } from '@lucide/angular';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatChipsModule } from '@angular/material/chips';
import { ClientesService, type HistorialCliente } from '../../../core/services/clientes.service';
import type { Cliente } from '../../../core/models/cliente.model';

@Component({
  selector: 'app-clientes-list',
  standalone: true,
  imports: [
    FormsModule,
    DecimalPipe,
    DatePipe,
    LucideSearch,
    LucideX,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatCardModule,
    MatTableModule,
    MatChipsModule,
  ],
  templateUrl: './clientes-list.html',
  styleUrl: './clientes-list.scss',
})
export class ClientesList {
  private readonly clientesService = inject(ClientesService);

  readonly clientes = signal<Cliente[]>([]);
  readonly filtro = signal('');
  readonly seleccionadoId = signal<string | null>(null);
  readonly historial = signal<HistorialCliente | null>(null);
  readonly cargandoHistorial = signal(false);

  readonly displayedColumns = ['nombre', 'telefono', 'zona'];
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

  seleccionar(cliente: Cliente) {
    this.seleccionadoId.set(cliente.id);
    this.historial.set(null);
    this.cargandoHistorial.set(true);
    this.clientesService.historial(cliente.id).subscribe({
      next: (h) => {
        this.historial.set(h);
        this.cargandoHistorial.set(false);
      },
      error: () => this.cargandoHistorial.set(false),
    });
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
}
