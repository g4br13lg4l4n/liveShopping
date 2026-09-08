import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideSearch, LucideWallet } from '@lucide/angular';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { PedidosService } from '../../core/services/pedidos.service';
import { PagosService } from '../../core/services/pagos.service';
import type { Pedido } from '../../core/models/pedido.model';
import type { MetodoPago } from '../../core/models/pago.model';
import {
  estadoPagoInfo,
  montoPagado,
  montoPendiente,
  totalACobrar,
} from '../../core/services/pedidos-metrics.util';
import { AbonoDialog, type AbonoDialogResult } from './abono-dialog';

const ETIQUETAS_METODO: Record<MetodoPago, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  tarjeta: 'Tarjeta',
  link_pago: 'Link de pago',
};

@Component({
  selector: 'app-pagos',
  standalone: true,
  imports: [
    FormsModule,
    CurrencyPipe,
    LucideSearch,
    LucideWallet,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatCardModule,
    MatCheckboxModule,
    MatDialogModule,
  ],
  templateUrl: './pagos.html',
  styleUrl: './pagos.scss',
})
export class Pagos {
  private readonly pedidosService = inject(PedidosService);
  private readonly pagosService = inject(PagosService);
  private readonly dialog = inject(MatDialog);

  readonly pedidos = signal<Pedido[]>([]);
  readonly cargando = signal(true);
  readonly filtroTexto = signal('');
  readonly soloPendientes = signal(true);
  readonly guardando = signal(false);

  readonly ETIQUETAS_METODO = ETIQUETAS_METODO;
  readonly metodos = Object.keys(ETIQUETAS_METODO) as MetodoPago[];
  readonly estadoPagoInfo = estadoPagoInfo;
  readonly montoPendiente = montoPendiente;
  readonly montoPagado = montoPagado;
  readonly totalACobrar = totalACobrar;

  readonly filtrados = computed(() => {
    const texto = this.filtroTexto().trim().toLowerCase();
    return this.pedidos()
      .filter((p) => p.estado !== 'cancelado')
      .filter((p) => !this.soloPendientes() || montoPendiente(p) > 0.005)
      .filter((p) => !texto || p.cliente?.nombre?.toLowerCase().includes(texto) || String(p.numero).includes(texto))
      .sort((a, b) => montoPendiente(b) - montoPendiente(a));
  });

  readonly totalPendiente = computed(() =>
    this.pedidos()
      .filter((p) => p.estado !== 'cancelado')
      .reduce((suma, p) => suma + montoPendiente(p), 0),
  );

  constructor() {
    this.cargar();
  }

  cargar() {
    this.cargando.set(true);
    this.pedidosService.listar().subscribe({
      next: (pedidos) => {
        this.pedidos.set(pedidos);
        this.cargando.set(false);
      },
      error: () => this.cargando.set(false),
    });
  }

  abrirAbono(pedido: Pedido) {
    const ref = this.dialog.open(AbonoDialog, {
      width: '420px',
      data: {
        pedido,
        metodos: this.metodos,
        etiquetasMetodo: this.ETIQUETAS_METODO,
        montoSugerido: montoPendiente(pedido),
      },
    });

    ref.afterClosed().subscribe((resultado: AbonoDialogResult | undefined) => {
      if (!resultado || resultado.monto <= 0) return;
      this.guardando.set(true);
      this.pagosService.registrar(pedido.id, resultado).subscribe({
        next: () => {
          this.guardando.set(false);
          this.cargar();
        },
        error: () => this.guardando.set(false),
      });
    });
  }
}
