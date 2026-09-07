import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZonelessChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors, withFetch } from '@angular/common/http';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideNativeDateAdapter } from '@angular/material/core';
import { provideLucideConfig } from '@lucide/angular';
import { routes } from './app.routes';
import { authInterceptor } from './core/interceptors/auth.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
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
