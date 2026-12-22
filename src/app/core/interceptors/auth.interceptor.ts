import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { Injector, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, throwError } from 'rxjs';
import { catchError, filter, finalize, shareReplay, switchMap, take } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { NotificationService } from '../../shared/services/notification.service';
import { AuthService } from '../services/auth.service';

/** Marca una petición que ya se reintentó tras renovar la sesión, para no entrar en bucle. */
export const REINTENTO_SESION = new HttpContextToken<boolean>(() => false);

const METODOS_SEGUROS = new Set(['GET', 'HEAD', 'OPTIONS']);
const RUTAS_SIN_RENOVAR = ['/auth/login', '/auth/ingreso', '/auth/codigo', '/auth/registro', '/auth/refresh', '/auth/logout'];

// Una sola renovación a la vez aunque fallen varias peticiones juntas
let renovando: Observable<unknown> | null = null;

/**
 * Sesión con cookies HttpOnly:
 * - Todas las peticiones van con withCredentials para que el navegador mande las cookies.
 * - Las que cambian datos llevan X-XSRF-TOKEN copiado de la cookie XSRF-TOKEN (protección CSRF).
 * - Un 401 intenta renovar la sesión una vez con /auth/refresh y repite la petición.
 * El JWT nunca pasa por JavaScript.
 */
export const AuthInterceptor: HttpInterceptorFn = (req, next) => {
  const injector = inject(Injector);

  return next(preparar(req)).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)
        || error.status !== 401
        || req.context.get(REINTENTO_SESION)
        || RUTAS_SIN_RENOVAR.some(ruta => req.url.includes(ruta))) {
        return throwError(() => error);
      }

      if (!renovando) {
        const refresh = new HttpRequest('POST', `${environment.apiUrl}/auth/refresh`, {});
        renovando = next(preparar(refresh)).pipe(
          // next() emite antes el evento "enviado": hay que esperar la respuesta con la cookie nueva
          filter(evento => evento instanceof HttpResponse),
          take(1),
          // Dentro de la renovación compartida: se ejecuta una sola vez y antes de que se limpie el estado
          catchError(fallo => {
            sesionExpirada(injector, req.url);
            return throwError(() => fallo);
          }),
          finalize(() => { renovando = null; }),
          shareReplay(1)
        );
      }

      return renovando.pipe(
        catchError(() => throwError(() => error)),
        switchMap(() => next(preparar(req.clone({
          context: req.context.set(REINTENTO_SESION, true)
        }))))
      );
    })
  );
};

function preparar(req: HttpRequest<unknown>): HttpRequest<unknown> {
  const csrf = METODOS_SEGUROS.has(req.method.toUpperCase()) ? null : leerCookie('XSRF-TOKEN');
  return req.clone({
    withCredentials: true,
    setHeaders: csrf ? { 'X-XSRF-TOKEN': csrf } : {}
  });
}

function leerCookie(nombre: string): string | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const par = document.cookie.split('; ').find(c => c.startsWith(`${nombre}=`));
  return par ? decodeURIComponent(par.substring(nombre.length + 1)) : null;
}

function sesionExpirada(injector: Injector, url: string): void {
  const auth = injector.get(AuthService);
  const habiaSesion = auth.isAuthenticated();
  auth.logoutLocal();
  // En una página pública, el chequeo de /auth/me al arrancar es silencioso
  const actual = typeof location === 'undefined' ? '' : location.pathname + location.search;
  const paginaPrivada = /^\/(admin|mi-viaje)(\/|\?|$)/.test(actual);
  if (habiaSesion && (paginaPrivada || !url.includes('/auth/me'))) {
    injector.get(NotificationService).error('Tu sesión ha expirado. Inicia sesión de nuevo.', 'Sesión expirada');
    injector.get(Router).navigate(['/login'], paginaPrivada ? { queryParams: { returnUrl: actual } } : {});
  }
}
