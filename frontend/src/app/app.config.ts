import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZonelessChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors, withFetch } from '@angular/common/http';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideNativeDateAdapter } from '@angular/material/core';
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
  ],
};
