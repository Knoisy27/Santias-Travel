import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';
import { isJwtExpired, stripBearerPrefix } from '../utils/jwt-token.util';

export const AuthInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const token = authService.getToken();

  let headers = req.headers;
  if (token && !isJwtExpired(token)) {
    const rawToken = stripBearerPrefix(token);
    headers = headers.set('Authorization', `Bearer ${rawToken}`);
  }

  return next(req.clone({
    headers,
    withCredentials: true
  }));
};
