import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs/operators';
import { AuthService } from '../services/auth.service';

/** Quien ya tiene sesión no vuelve a ver el ingreso ni el registro. */
export const soloVisitantes: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.user()) {
    return true;
  }
  // El perfil guardado puede ser de una sesión ya vencida: se confirma con el back antes de redirigir
  return auth.cargarPerfil().pipe(
    map(usuario => usuario ? router.createUrlTree([usuario.role === 'user' ? '/mi-viaje' : '/']) : true)
  );
};
