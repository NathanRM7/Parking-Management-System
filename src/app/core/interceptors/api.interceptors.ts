import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth/auth.service';
import { ToastService } from '../services/toast.service';

const AUTH_URL = `${environment.apiBaseUrl}/auth/`;
/** These must not trigger a refresh: a 401 from them is the final answer. */
const NO_RETRY = ['login', 'refresh', 'logout'].map((action) => AUTH_URL + action);

/** The access cookie is short-lived: on a 401, refresh once and repeat the request. */
export const sessionInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  if (!req.url.startsWith(environment.apiBaseUrl) || NO_RETRY.includes(req.url)) return next(req);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status !== 401) return throwError(() => error);
      return auth.refresh().pipe(
        catchError(() => {
          auth.logout();
          return throwError(() => error);
        }),
        switchMap(() => next(withCurrentXsrfToken(req))),
      );
    }),
  );
};

/** Angular added the header before the refresh replaced the cookie, so set it again. */
function withCurrentXsrfToken(req: HttpRequest<unknown>): HttpRequest<unknown> {
  const token = /(?:^|;\s*)XSRF-TOKEN=([^;]*)/.exec(document.cookie)?.[1];
  if (!token || req.method === 'GET' || req.method === 'HEAD') return req;
  return req.clone({ setHeaders: { 'X-XSRF-TOKEN': decodeURIComponent(token) } });
}

/** Turns an HTTP failure into an Error carrying the API's message, which the screens display. */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const toast = inject(ToastService);
  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      const unavailable = error.status === 0 || error.status >= 500;
      if (unavailable) toast.error('The server is unavailable.');
      const message = unavailable
        ? 'The server is unavailable.'
        : error.status === 429
          ? 'Too many attempts. Try again in a minute.'
          : (error.error?.title ?? 'The request failed.');
      return throwError(() => new Error(message));
    }),
  );
};
