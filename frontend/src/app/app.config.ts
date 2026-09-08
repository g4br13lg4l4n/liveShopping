import {
  ApplicationConfig,
  LOCALE_ID,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeEsMX from '@angular/common/locales/es-MX';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors, withFetch } from '@angular/common/http';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideNativeDateAdapter } from '@angular/material/core';
import { provideLucideConfig } from '@lucide/angular';
import { routes } from './app.routes';
import { authInterceptor } from './core/interceptors/auth.interceptor';

// Sin esto Angular formatea con en-US: las fechas salian como
// "9/7/26, 9:57 PM" (mes/dia y reloj de 12 h) en vez de "07/09/26, 21:57".
// Afecta a todos los pipes de fecha/numero/moneda y tambien al calendario
// y al reloj de Material (nombres de meses y dias en español, 24 h).
registerLocaleData(localeEsMX, 'es-MX');

export const appConfig: ApplicationConfig = {
  providers: [
    { provide: LOCALE_ID, useValue: 'es-MX' },
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(routes),
    provideHttpClient(withFetch(), withInterceptors([authInterceptor])),
    // Necesario para las animaciones de Angular Material (menus, dialogs,
    // slide-toggle, ripple, etc.).
    provideAnimationsAsync(),
    // Adaptador de fechas nativo (usa el objeto Date de JS) para
    // mat-datepicker / mat-timepicker, usados en Lives.
    provideNativeDateAdapter(),
    // Trazo mas fino por defecto para todos los iconos (Lucide usa 2 por
    // defecto): a los tamaños pequeños que usamos en la barra lateral y los
    // botones, un trazo de 2 hace que los detalles internos del icono (el
    // "+" de circle-plus, las lineas del clipboard, etc.) se junten y se
    // vean como una mancha solida en vez de un icono nitido.
    provideLucideConfig({ strokeWidth: 1.6 }),
  ],
};
