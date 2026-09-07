import {
  Component,
  ElementRef,
  Input,
  Output,
  EventEmitter,
  ViewChild,
  AfterViewInit,
  OnDestroy,
  OnChanges,
  SimpleChanges,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { LucideSearch, LucideLocate } from '@lucide/angular';
import * as L from 'leaflet';

// Los iconos default de Leaflet apuntan a rutas relativas que el bundler
// de Angular no resuelve; se apunta a la carpeta que angular.json copia
// desde node_modules/leaflet/dist/images (ver assets en angular.json).
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'leaflet/marker-icon-2x.png',
  iconUrl: 'leaflet/marker-icon.png',
  shadowUrl: 'leaflet/marker-shadow.png',
});

export interface PuntoMapa {
  id: string;
  lat: number;
  lng: number;
  etiqueta?: string;
  /** Se resalta con un icono distinto (ej. la entrega seleccionada en la lista). */
  activo?: boolean;
}

export interface UbicacionElegida {
  lat: number;
  lng: number;
  /** Texto de la direccion tal como lo devolvio el buscador (Nominatim). */
  direccion?: string;
}

interface ResultadoNominatim {
  lat: string;
  lon: string;
  display_name: string;
}

// Centro por defecto cuando no hay ninguna coordenada aun (CDMX, punto de
// partida razonable para un negocio en Mexico; se ajusta apenas hay un
// dato real).
const CENTRO_DEFECTO: [number, number] = [19.4326, -99.1332];
const ZOOM_DEFECTO = 12;
const ZOOM_PUNTO = 15;

/**
 * Componente de mapa reutilizable (Leaflet + tiles de OpenStreetMap, sin
 * API key). Tres modos:
 *  - 'picker': buscador de direcciones (Nominatim) + marcador arrastrable
 *    para ajustar el punto exacto. Emite ubicacionElegida al mover/buscar.
 *  - 'lectura': un solo punto fijo, no editable (ej. direccion guardada).
 *  - 'multi': varios puntos a la vez (ej. entregas pendientes del dia).
 *    Emite puntoClic al tocar un marcador.
 *
 * Nota: Nominatim tiene una politica de uso moderado (uso personal/bajo
 * volumen); si el uso de busqueda de direcciones crece mucho, conviene
 * pasar a un proveedor de pago o cachear resultados en el backend.
 */
@Component({
  selector: 'app-mapa',
  standalone: true,
  imports: [
    FormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    LucideSearch,
    LucideLocate,
  ],
  template: `
    @if (modo === 'picker') {
      <div class="buscador">
        <mat-form-field appearance="outline" class="campo-busqueda">
          <mat-label>Buscar direccion</mat-label>
          <input
            matInput
            [(ngModel)]="textoBusqueda"
            (keydown.enter)="buscarDireccion()"
            placeholder="Calle, colonia, ciudad..."
          />
          @if (buscando()) {
            <mat-spinner matSuffix diameter="18" />
          }
        </mat-form-field>
        <button mat-icon-button type="button" (click)="buscarDireccion()" [disabled]="buscando()">
          <svg lucideSearch [size]="18"></svg>
        </button>
      </div>
      @if (resultados().length > 0) {
        <ul class="resultados">
          @for (r of resultados(); track r.display_name) {
            <li>
              <button type="button" (click)="elegirResultado(r)">{{ r.display_name }}</button>
            </li>
          }
        </ul>
      }
      <p class="ayuda">
        <svg lucideLocate [size]="14"></svg>
        Arrastra el marcador para ajustar el punto exacto.
      </p>
    }
    <div #contenedor class="lienzo" [class.lienzo-chico]="modo !== 'multi'"></div>
  `,
  styles: `
    :host {
      display: block;
    }
    .buscador {
      display: flex;
      align-items: center;
      gap: 4px;
      margin-bottom: 6px;
    }
    .campo-busqueda {
      flex: 1;
    }
    .resultados {
      list-style: none;
      margin: 0 0 6px;
      padding: 0;
      max-height: 160px;
      overflow-y: auto;
      border: 1px solid var(--muted, #ccc);
      border-radius: 6px;
    }
    .resultados li button {
      width: 100%;
      text-align: left;
      padding: 6px 10px;
      background: none;
      border: none;
      cursor: pointer;
      font-size: 0.85rem;
    }
    .resultados li button:hover {
      background: rgba(0, 0, 0, 0.05);
    }
    .ayuda {
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: 0.75rem;
      color: var(--muted, #666);
      margin: 0 0 6px;
    }
    .lienzo {
      width: 100%;
      height: 360px;
      border-radius: 8px;
      overflow: hidden;
    }
    .lienzo-chico {
      height: 220px;
    }
  `,
})
export class Mapa implements AfterViewInit, OnDestroy, OnChanges {
  private readonly http = inject(HttpClient);

  @Input() modo: 'picker' | 'lectura' | 'multi' = 'lectura';
  @Input() lat: number | null = null;
  @Input() lng: number | null = null;
  @Input() puntos: PuntoMapa[] = [];

  @Output() ubicacionElegida = new EventEmitter<UbicacionElegida>();
  @Output() puntoClic = new EventEmitter<string>();

  @ViewChild('contenedor') private contenedorRef!: ElementRef<HTMLDivElement>;

  protected textoBusqueda = '';
  protected readonly buscando = signal(false);
  protected readonly resultados = signal<ResultadoNominatim[]>([]);

  private mapa: L.Map | null = null;
  private marcadorUnico: L.Marker | null = null;
  private marcadoresMulti = new Map<string, L.Marker>();
  private vistaInicial = false;

  ngAfterViewInit(): void {
    this.mapa = L.map(this.contenedorRef.nativeElement).setView(
      this.puntoInicial(),
      this.tieneCoordenadas() ? ZOOM_PUNTO : ZOOM_DEFECTO,
    );
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(this.mapa);

    if (this.modo === 'multi') {
      this.pintarPuntosMulti();
    } else {
      this.pintarMarcadorUnico();
    }
    this.vistaInicial = true;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.vistaInicial || !this.mapa) return;
    if (changes['puntos'] && this.modo === 'multi') this.pintarPuntosMulti();
    if ((changes['lat'] || changes['lng']) && this.modo !== 'multi') this.pintarMarcadorUnico(true);
  }

  ngOnDestroy(): void {
    this.mapa?.remove();
  }

  private puntoInicial(): [number, number] {
    if (this.tieneCoordenadas()) return [this.lat!, this.lng!];
    if (this.modo === 'multi' && this.puntos.length > 0) {
      return [this.puntos[0].lat, this.puntos[0].lng];
    }
    return CENTRO_DEFECTO;
  }

  private tieneCoordenadas(): boolean {
    return this.lat != null && this.lng != null;
  }

  private pintarMarcadorUnico(recentrar = false): void {
    if (!this.mapa) return;
    if (!this.tieneCoordenadas()) {
      if (this.marcadorUnico) {
        this.marcadorUnico.remove();
        this.marcadorUnico = null;
      }
      return;
    }
    const posicion: L.LatLngExpression = [this.lat!, this.lng!];
    if (!this.marcadorUnico) {
      this.marcadorUnico = L.marker(posicion, { draggable: this.modo === 'picker' }).addTo(this.mapa);
      if (this.modo === 'picker') {
        this.marcadorUnico.on('dragend', () => {
          const pos = this.marcadorUnico!.getLatLng();
          this.ubicacionElegida.emit({ lat: pos.lat, lng: pos.lng });
        });
      }
    } else {
      this.marcadorUnico.setLatLng(posicion);
    }
    if (recentrar) this.mapa.setView(posicion, Math.max(this.mapa.getZoom(), ZOOM_PUNTO));
  }

  private pintarPuntosMulti(): void {
    if (!this.mapa) return;
    const idsVigentes = new Set(this.puntos.map((p) => p.id));
    for (const [id, marcador] of this.marcadoresMulti) {
      if (!idsVigentes.has(id)) {
        marcador.remove();
        this.marcadoresMulti.delete(id);
      }
    }
    for (const punto of this.puntos) {
      let marcador = this.marcadoresMulti.get(punto.id);
      const posicion: L.LatLngExpression = [punto.lat, punto.lng];
      if (!marcador) {
        marcador = L.marker(posicion).addTo(this.mapa);
        marcador.on('click', () => this.puntoClic.emit(punto.id));
        this.marcadoresMulti.set(punto.id, marcador);
      } else {
        marcador.setLatLng(posicion);
      }
      if (punto.etiqueta) marcador.bindTooltip(punto.etiqueta);
      marcador.setZIndexOffset(punto.activo ? 1000 : 0);
    }
    if (this.puntos.length > 0) {
      const grupo = L.featureGroup(Array.from(this.marcadoresMulti.values()));
      this.mapa.fitBounds(grupo.getBounds().pad(0.2), { maxZoom: ZOOM_PUNTO });
    }
  }

  /** Centra el mapa en un punto especifico (usado desde Entregas al elegir una fila de la lista). */
  centrarEn(id: string): void {
    const marcador = this.marcadoresMulti.get(id);
    if (marcador && this.mapa) {
      this.mapa.setView(marcador.getLatLng(), Math.max(this.mapa.getZoom(), ZOOM_PUNTO));
      marcador.openTooltip();
    }
  }

  protected buscarDireccion(): void {
    const texto = this.textoBusqueda.trim();
    if (texto.length < 3) return;
    this.buscando.set(true);
    this.resultados.set([]);
    this.http
      .get<ResultadoNominatim[]>('https://nominatim.openstreetmap.org/search', {
        params: { q: texto, format: 'json', limit: '5' },
      })
      .subscribe({
        next: (resultados) => {
          this.resultados.set(resultados);
          this.buscando.set(false);
        },
        error: () => this.buscando.set(false),
      });
  }

  protected elegirResultado(resultado: ResultadoNominatim): void {
    const lat = parseFloat(resultado.lat);
    const lng = parseFloat(resultado.lon);
    this.resultados.set([]);
    this.textoBusqueda = resultado.display_name;
    this.lat = lat;
    this.lng = lng;
    this.pintarMarcadorUnico(true);
    this.ubicacionElegida.emit({ lat, lng, direccion: resultado.display_name });
  }
}
