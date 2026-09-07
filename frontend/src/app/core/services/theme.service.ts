import { Injectable, effect, signal } from '@angular/core';

const CLAVE_ALMACENAMIENTO = 'bazar-tema';
type Tema = 'claro' | 'oscuro';

/**
 * Controla el modo claro/oscuro manual de la app (interruptor en la barra
 * lateral). A propósito NO se usa `prefers-color-scheme` automático: ya
 * tuvimos un bug donde pantallas con colores fijos quedaban ilegibles si el
 * sistema operativo estaba en modo oscuro. Con un interruptor explícito, la
 * persona decide y el tema se recuerda entre sesiones (localStorage).
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly tema = signal<Tema>(this.leerTemaGuardado());

  constructor() {
    effect(() => {
      const oscuro = this.tema() === 'oscuro';
      document.documentElement.classList.toggle('tema-oscuro', oscuro);
      try {
        localStorage.setItem(CLAVE_ALMACENAMIENTO, this.tema());
      } catch {
        // localStorage puede no estar disponible (modo privado, etc.); no es critico.
      }
    });
  }

  esOscuro(): boolean {
    return this.tema() === 'oscuro';
  }

  alternar(): void {
    this.tema.set(this.tema() === 'oscuro' ? 'claro' : 'oscuro');
  }

  private leerTemaGuardado(): Tema {
    try {
      return localStorage.getItem(CLAVE_ALMACENAMIENTO) === 'oscuro' ? 'oscuro' : 'claro';
    } catch {
      return 'claro';
    }
  }
}
