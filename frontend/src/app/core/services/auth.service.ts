import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, of, shareReplay, tap, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { Usuario } from '../models/usuario.model';

interface LoginResponse {
  accessToken: string;
  usuario: Usuario;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/auth`;

  /**
   * El access token vive SOLO en memoria (nunca en localStorage/sessionStorage):
   * si un XSS lograra ejecutar JS, no encontraria un token persistente que robar.
   * Al refrescar la pagina se pierde y se recupera llamando a /auth/refresh,
   * que usa la cookie httpOnly del refresh token (invisible a JavaScript).
   */
  private readonly accessTokenSignal = signal<string | null>(null);
  private readonly usuarioSignal = signal<Usuario | null>(null);

  readonly usuario = this.usuarioSignal.asReadonly();
  readonly estaAutenticado = computed(() => this.usuarioSignal() !== null);

  private refrescando$: Observable<boolean> | null = null;

  getAccessToken(): string | null {
    return this.accessTokenSignal();
  }

  login(email: string, password: string): Observable<Usuario> {
    return this.http
      .post<LoginResponse>(`${this.baseUrl}/login`, { email, password }, { withCredentials: true })
      .pipe(
        tap((res) => {
          this.accessTokenSignal.set(res.accessToken);
          this.usuarioSignal.set(res.usuario);
        }),
        map((res) => res.usuario),
      );
  }

  /** Intenta recuperar la sesion al recargar la app, usando la cookie de refresh. */
  intentarRestaurarSesion(): Observable<boolean> {
    return this.refrescarToken();
  }

  refrescarToken(): Observable<boolean> {
    if (this.refrescando$) return this.refrescando$;

    this.refrescando$ = this.http
      .post<LoginResponse>(`${this.baseUrl}/refresh`, {}, { withCredentials: true })
      .pipe(
        tap((res) => {
          this.accessTokenSignal.set(res.accessToken);
          this.usuarioSignal.set(res.usuario);
        }),
        map(() => true),
        catchError(() => {
          this.accessTokenSignal.set(null);
          this.usuarioSignal.set(null);
          return of(false);
        }),
        tap(() => (this.refrescando$ = null)),
        shareReplay(1),
      );

    return this.refrescando$;
  }

  logout(): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/logout`, {}, { withCredentials: true }).pipe(
      tap(() => {
        this.accessTokenSignal.set(null);
        this.usuarioSignal.set(null);
      }),
      catchError(() => {
        this.accessTokenSignal.set(null);
        this.usuarioSignal.set(null);
        return of(null);
      }),
    );
  }
}
