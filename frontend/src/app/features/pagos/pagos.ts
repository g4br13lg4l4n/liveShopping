import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LucideCheck, LucideSearch, LucideWallet } from '@lucide/angular';
import { PedidosService } from '../../core/services/pedidos.service';
import { PagosService } from '../../core/services/pagos.service';
import type { Pedido } from '../../core/models/pedido.model';
import type { MetodoPago } from '../../core/models/pago.model';
import { estadoPagoInfo, montoPendiente } from '../../core/services/pedidos-metrics.util';

const ETIQUETAS_METODO: Record<MetodoPago, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  tarjeta: 'Tarjeta',
  link_pago: 'Link de pago',
};

@Component({
  selector: 'app-pagos',
  standalone: true,
  imports: [FormsModule, CurrencyPipe, LucideCheck, LucideSearch, LucideWallet],
  templateUrl: './pagos.html',
  styleUrl: './pagos.scss',
})
export class Pagos {
  private readonly pedidosService = inject(PedidosService);
  private readonly pagosService = inject(PagosService);

  readonly pedidos = signal<Pedido[]>([]);
  readonly cargando = signal(true);
  readonly filtroTexto = signal('');
  readonly soloPendientes = signal(true);
  readonly pedidoAbonoId = signal<string | null>(null);
  readonly guardando = signal(false);

  readonly ETIQUETAS_METODO = ETIQUETAS_METODO;
  readonly metodos = Object.keys(ETIQUETAS_METODO) as MetodoPago[];
  readonly estadoPagoInfo = estadoPagoInfo;
  readonly montoPendiente = montoPendiente;

  metodoAbono: MetodoPago = 'efectivo';
  montoAbono = 0;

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
    this.pedidoAbonoId.set(pedido.id);
    this.metodoAbono = 'efectivo';
    this.montoAbono = montoPendiente(pedido);
  }

  cerrarAbono() {
    this.pedidoAbonoId.set(null);
  }

  registrarAbono(pedido: Pedido) {
    if (this.montoAbono <= 0) return;
    this.guardando.set(true);
    this.pagosService
      .registrar(pedido.id, { metodo: this.metodoAbono, monto: this.montoAbono })
      .subscribe({
        next: () => {
          this.guardando.set(false);
          this.pedidoAbonoId.set(null);
          this.cargar();
        },
        error: () => this.guardando.set(false),
      });
  }
}
