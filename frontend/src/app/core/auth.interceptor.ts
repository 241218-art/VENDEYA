import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (!targetsApi(request.url)) return next(request);

  const auth = inject(AuthService);
  return from(auth.accessToken()).pipe(
    catchError((error: unknown) => {
      auth.logout();
      return throwError(() => error);
    }),
    switchMap((token) => {
      const authenticatedRequest = withToken(request, token);
      return next(authenticatedRequest).pipe(
        catchError((error: unknown) => {
          if (!isUnauthorized(error)) return throwError(() => error);

          return from(auth.refreshAccessToken()).pipe(
            catchError((refreshError: unknown) => {
              auth.logout();
              return throwError(() => refreshError);
            }),
            switchMap((refreshedToken) => next(withToken(request, refreshedToken)).pipe(
              catchError((retryError: unknown) => {
                if (isUnauthorized(retryError)) auth.logout();
                return throwError(() => retryError);
              })
            ))
          );
        })
      );
    })
  );
};

function withToken(
  request: Parameters<HttpInterceptorFn>[0],
  token: string | undefined
): Parameters<HttpInterceptorFn>[0] {
  return token
    ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : request;
}

function isUnauthorized(error: unknown): error is HttpErrorResponse {
  return error instanceof HttpErrorResponse && error.status === 401;
}

function targetsApi(url: string): boolean {
  const origin = window.location.origin;
  try {
    const parsedUrl = new URL(url, origin);
    return parsedUrl.origin === origin
      && (parsedUrl.pathname === '/api' || parsedUrl.pathname.startsWith('/api/'));
  } catch {
    return false;
  }
}
