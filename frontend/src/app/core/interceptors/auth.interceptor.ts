import { inject } from '@angular/core';
import type { HttpInterceptorFn } from '@angular/common/http';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { environment } from '../../../environments/environment';

/**
 * Adjunta el access token a cada llamada a nuestra API y, si el backend
 * responde 401 (token vencido), intenta UNA vez refrescarlo con la cookie
 * httpOnly y reintenta la peticion original. Si el refresh tambien falla,
 * deja que el error 401 siga su curso (el guard de rutas redirige a login).
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);

  if (!req.url.startsWith(environment.apiUrl)) {
    return next(req);
  }

  const token = authService.getAccessToken();
  const conCredenciales = req.clone({ withCredentials: true });
  const conToken = token
    ? conCredenciales.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : conCredenciales;

  const esAuthEndpoint = req.url.includes('/auth/login') || req.url.includes('/auth/refresh');

  return next(conToken).pipe(
    catchError((error) => {
      if (error?.status === 401 && !esAuthEndpoint) {
        return authService.refrescarToken().pipe(
          switchMap((exito) => {
            if (!exito) return throwError(() => error);
            const nuevoToken = authService.getAccessToken();
            const reintento = conCredenciales.clone({
              setHeaders: { Authorization: `Bearer ${nuevoToken}` },
            });
            return next(reintento);
          }),
        );
      }
      return throwError(() => error);
    }),
  );
};
