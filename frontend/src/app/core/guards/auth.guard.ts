import { inject } from '@angular/core';
import { Router } from '@angular/router';
import type { CanActivateFn } from '@angular/router';
import { map, catchError, of } from 'rxjs';
import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.estaAutenticado()) return true;

  // Puede que la sesion siga viva via el refresh token (cookie httpOnly)
  // aunque se haya perdido el access token en memoria (recarga de pagina).
  return authService.intentarRestaurarSesion().pipe(
    map((exito) => exito || router.createUrlTree(['/login'])),
    catchError(() => of(router.createUrlTree(['/login']))),
  );
};

export const soloAdminGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const usuario = authService.usuario();
  return usuario?.rol === 'admin' || router.createUrlTree(['/']);
};
