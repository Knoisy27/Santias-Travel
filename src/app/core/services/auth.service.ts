import { Injectable, signal, computed, inject, Injector } from '@angular/core';
import { Observable, BehaviorSubject, of, throwError } from 'rxjs';
import { tap, catchError, map, timeout } from 'rxjs/operators';
import { ApiService } from './api.service';
import { environment } from '../../../environments/environment';
import { SessionEventsService } from './session-events.service';

export interface LoginRequest {
  username: string;
  password: string;
}

// Los tokens ya no llegan en el cuerpo: el back los pone en cookies HttpOnly que JS no puede leer.
export interface LoginResponse {
  username: string;
  nombre: string;
  apellido: string;
  rol: string;
  message: string;
  timestamp: string;
}

interface PerfilMe {
  username: string;
  nombre: string;
  apellido: string;
  rol: string;
}

export interface User {
  username: string;
  name: string;
  role: 'admin' | 'agent' | 'user';
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  // Versión anterior guardaba aquí el JWT: se borra al arrancar.
  private readonly tokenKeyAntiguo = 'santias_travel_token';
  // Solo el perfil visible (nombre y rol), sin tokens: sirve para pintar la UI y los guards al recargar.
  // El back sigue decidiendo con la cookie; si la sesión no es válida, /auth/me lo corrige.
  private readonly userKey = 'santias_travel_user';
  
  // Signals para el estado de autenticación
  private _isAuthenticated = signal(false);
  private _user = signal<User | null>(null);
  
  // Observables públicos
  public isAuthenticated$ = new BehaviorSubject<boolean>(false);
  public user$ = new BehaviorSubject<User | null>(null);
  
  // Computed signals
  public isAuthenticated = computed(() => this._isAuthenticated());
  public user = computed(() => this._user());
  
  private sessionEvents = inject(SessionEventsService);
  private injector = inject(Injector);
  
  constructor(private apiService: ApiService) {
    this.initializeAuth();
  }
  
  private initializeAuth(): void {
    // Verificar que estamos en el navegador (no en SSR)
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
      return;
    }

    localStorage.removeItem(this.tokenKeyAntiguo);
    const userStr = localStorage.getItem(this.userKey);
    if (!userStr) {
      return;
    }
    try {
      this.marcarSesion(JSON.parse(userStr) as User, false);
    } catch (error) {
      console.error('Error al parsear datos de usuario:', error);
      this.clearAuth();
      return;
    }
    // Confirmar con el back que la cookie de sesión sigue valiendo.
    // Diferido: el interceptor usa este servicio y aún se está construyendo.
    queueMicrotask(() => this.cargarPerfil().subscribe());
  }

  /**
   * Pide el perfil al back con la cookie de sesión. Si no hay sesión, limpia el estado local.
   */
  cargarPerfil(): Observable<User | null> {
    return this.apiService['http'].get<PerfilMe>(`${this.apiService['baseUrl']}/auth/me`, {
      withCredentials: true
    }).pipe(
      map(perfil => {
        const user = this.aUsuario(perfil);
        this.marcarSesion(user, true);
        return user;
      }),
      catchError(() => {
        this.clearAuth();
        return of(null);
      })
    );
  }

  /**
   * Renueva el access token con la cookie refresh-token. El back responde con una cookie nueva.
   */
  renovarSesion(): Observable<unknown> {
    return this.apiService['http'].post(`${this.apiService['baseUrl']}/auth/refresh`, {}, {
      withCredentials: true
    });
  }

  private aUsuario(datos: { username: string; nombre: string; apellido: string; rol: string }): User {
    return {
      username: datos.username,
      name: `${datos.nombre} ${datos.apellido}`.trim(),
      role: datos.rol.toLowerCase() as User['role']
    };
  }
  
  /**
   * Iniciar sesión
   */
  login(credentials: LoginRequest): Observable<LoginResponse> {
    
    // Hacer petición directa sin envolver en ApiResponse
    return this.apiService['http'].post<LoginResponse>(`${this.apiService['baseUrl']}/auth/login`, credentials, {
      withCredentials: true
    }).pipe(tap(data => this.guardarSesion(data)), catchError(error => this.falloLogin(error)));
  }

  pedirCodigo(correo: string, proposito: 'INGRESO' | 'REGISTRO'): Observable<{ mensaje: string }> {
    return this.apiService['http'].post<{ mensaje: string }>(`${this.apiService['baseUrl']}/auth/codigo`, {
      correo,
      proposito
    });
  }

  ingresarConCodigo(correo: string, codigo: string): Observable<LoginResponse> {
    return this.apiService['http'].post<LoginResponse>(`${this.apiService['baseUrl']}/auth/ingreso`, {
      correo,
      codigo
    }, { withCredentials: true }).pipe(
      tap(data => this.guardarSesion(data)),
      catchError(error => this.falloLogin(error))
    );
  }

  private guardarSesion(data: LoginResponse): void {
    this.marcarSesion(this.aUsuario(data), true);
    this.sessionEvents.emitLoginSuccess();
    setTimeout(() => {
      this.activateTimerAfterLogin();
    }, 500);
  }

  private falloLogin(error: unknown): Observable<never> {
    console.error('Error en login:', error);
    return throwError(() => error);
  }
  
  /**
   * Cerrar sesión completo (con notificación al backend)
   */
  logout(reason?: string): void {
    const habiaSesion = this._isAuthenticated();
    
    // Emitir evento de logout
    this.sessionEvents.emitLogout(reason || 'Logout manual');
    
    // Limpiar datos locales inmediatamente
    this.clearAuth();
    
    // El back invalida los tokens y borra las cookies (sin bloquear)
    if (habiaSesion) {
      this.notifyLogoutToBackend();
    }
    
    if (reason && environment.session.logActivity) {
      console.log('AuthService: Logout ejecutado. Motivo:', reason);
    }
  }
  
  /**
   * Cerrar sesión solo local (sin notificar al backend)
   */
  logoutLocal(): void {
    this.clearAuth();
  }
  
  /**
   * Cierra la sesión en el back (invalida access y refresh token y borra las cookies)
   * y limpia el estado local. Completa aunque el back no responda.
   * El interceptor añade withCredentials y la cabecera CSRF.
   */
  cerrarSesion(): Observable<unknown> {
    return this.apiService['http'].post(`${this.apiService['baseUrl']}/auth/logout`, {}, {
      withCredentials: true
    }).pipe(
      timeout(5000),
      catchError((error) => {
        console.warn(' No se pudo notificar logout al backend:', error);
        return of(null);
      }),
      tap(() => this.clearAuth())
    );
  }

  private notifyLogoutToBackend(): void {
    this.cerrarSesion().subscribe();
  }
  
  /**
   * Verificar si el usuario tiene un rol específico
   */
  hasRole(role: User['role']): boolean {
    const user = this._user();
    return user?.role === role;
  }
  
  /**
   * Verificar si el usuario es admin
   */
  isAdmin(): boolean {
    return this.hasRole('admin');
  }
  
  /**
   * Verificar si el usuario es agente
   */
  isAgent(): boolean {
    return this.hasRole('agent');
  }
  
  /**
   * El token vive en una cookie HttpOnly que JS no puede leer; su vigencia la decide el back.
   * Se considera "expirado" solo si no hay sesión local.
   */
  isTokenExpired(): boolean {
    return !this._isAuthenticated();
  }
  
  private marcarSesion(user: User, guardar: boolean): void {
    if (guardar && typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
      localStorage.setItem(this.userKey, JSON.stringify(user));
    }
    this._user.set(user);
    this._isAuthenticated.set(true);
    this.isAuthenticated$.next(true);
    this.user$.next(user);
  }
  
  /**
   * Limpiar datos de autenticación
   */
  private clearAuth(): void {
    if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
      localStorage.removeItem(this.tokenKeyAntiguo);
      localStorage.removeItem(this.userKey);
    }
    
    this._user.set(null);
    this._isAuthenticated.set(false);
    
    this.isAuthenticated$.next(false);
    this.user$.next(null);
  }
  
  /**
   * Validar sesión con el backend
   */
  validateSession(): Observable<any> {
    const now = new Date().toLocaleTimeString();
    console.log(`[${now}] AuthService: Validando sesión con backend`);
    
    // Con cookies, no necesitamos enviar el token en el header
    return this.apiService['http'].post(`${this.apiService['baseUrl']}/auth/session/validate`, {}, {
      withCredentials: true
    }).pipe(
      tap(() => {
        const successTime = new Date().toLocaleTimeString();
        console.log(`[${successTime}] AuthService: Sesión válida`);
      }),
      catchError(error => {
        const errorTime = new Date().toLocaleTimeString();
        console.error(`[${errorTime}] AuthService: Error al validar sesión:`, error);
        throw error;
      })
    );
  }
  
  /**
   * Extender sesión por 1 hora más
   */
  extendSession(): Observable<any> {
    const now = new Date().toLocaleTimeString();
    console.log(`[${now}] AuthService: 🔄 Extendiendo sesión por 1 hora más`);
    
    // Con cookies, no necesitamos enviar el token en el header
    return this.apiService['http'].post(`${this.apiService['baseUrl']}/auth/session/extend`, {}, {
      withCredentials: true
    }).pipe(
      tap(() => {
        const successTime = new Date().toLocaleTimeString();
        console.log(`[${successTime}] AuthService: ✅ Sesión extendida exitosamente`);
      }),
      catchError(error => {
        const errorTime = new Date().toLocaleTimeString();
        console.error(`[${errorTime}] AuthService: ❌ Error al extender sesión:`, error);
        throw error;
      })
    );
  }

  /**
   * Activar timer después del login
   */
  private activateTimerAfterLogin(): void {
    const now = new Date().toLocaleTimeString();
    console.log(`[${now}] AuthService: 🚀 Activando timer después del login`);
    
    // Importar dinámicamente SessionManagerService para evitar dependencias circulares
    import('./session-manager.service').then(module => {
      const sessionManager = this.injector.get(module.SessionManagerService);
      sessionManager.activateTimerAfterLogin();
    });
  }
}
