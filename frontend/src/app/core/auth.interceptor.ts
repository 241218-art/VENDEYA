import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (!targetsApi(request.url)) return next(request);

  const auth = inject(AuthService);
  return authenticateRequest(request, next, auth);
};

function authenticateRequest(
  request: Parameters<HttpInterceptorFn>[0],
  next: Parameters<HttpInterceptorFn>[1],
  auth: AuthService
) {
  return from(auth.accessToken()).pipe(
    catchError((error: unknown) => logoutAndRethrow(auth, error)),
    switchMap((token) => sendAuthenticatedRequest(request, next, auth, token))
  );
}

function sendAuthenticatedRequest(
  request: Parameters<HttpInterceptorFn>[0],
  next: Parameters<HttpInterceptorFn>[1],
  auth: AuthService,
  token: string | undefined
) {
  return next(withToken(request, token)).pipe(
    catchError((error: unknown) => refreshAfterUnauthorized(request, next, auth, error))
  );
}

function refreshAfterUnauthorized(
  request: Parameters<HttpInterceptorFn>[0],
  next: Parameters<HttpInterceptorFn>[1],
  auth: AuthService,
  error: unknown
) {
  if (!isUnauthorized(error)) return throwError(() => error);

  return from(auth.refreshAccessToken()).pipe(
    catchError((refreshError: unknown) => logoutAndRethrow(auth, refreshError)),
    switchMap((token) => retryWithRefreshedToken(request, next, auth, token))
  );
}

function retryWithRefreshedToken(
  request: Parameters<HttpInterceptorFn>[0],
  next: Parameters<HttpInterceptorFn>[1],
  auth: AuthService,
  token: string
) {
  return next(withToken(request, token)).pipe(
    catchError((error: unknown) => {
      if (isUnauthorized(error)) auth.logout();
      return throwError(() => error);
    })
  );
}

function logoutAndRethrow(auth: AuthService, error: unknown) {
  auth.logout();
  return throwError(() => error);
}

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
  const configuredApiUrl = window.__VENDEYA_CONFIG__?.apiBaseUrl?.trim();
  const apiOrigin = configuredApiUrl ? safeOrigin(configuredApiUrl) : window.location.origin;
  if (!apiOrigin) return false;

  try {
    const parsedUrl = new URL(url, apiOrigin);
    return parsedUrl.origin === apiOrigin
      && (parsedUrl.pathname === '/api' || parsedUrl.pathname.startsWith('/api/'));
  } catch {
    return false;
  }
}

function safeOrigin(url: string): string | null {
  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== 'https:' || parsedUrl.username || parsedUrl.password) return null;
    return parsedUrl.origin;
  } catch {
    return null;
  }
}
