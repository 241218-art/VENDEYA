import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';

export const httpErrorInterceptor: HttpInterceptorFn = (request, next) => next(request).pipe(
  catchError((error: unknown) => {
    if (!(error instanceof HttpErrorResponse)) return throwError(() => error);

    const body = isRecord(error.error) ? error.error : {};
    const detail = typeof body['message'] === 'string' ? body['message'].trim() : '';
    const message = detail || messageForStatus(error.status);
    return throwError(() => new HttpErrorResponse({
      error: { ...body, message },
      headers: error.headers,
      status: error.status,
      statusText: error.statusText,
      url: error.url ?? undefined
    }));
  })
);

function messageForStatus(status: number): string {
  switch (status) {
    case 0:
      return 'No se pudo conectar con el servidor. Verifica tu conexión e inténtalo de nuevo.';
    case 400:
      return 'Revisa los datos ingresados e inténtalo de nuevo.';
    case 401:
      return 'La sesión expiró. Inicia sesión nuevamente.';
    case 403:
      return 'Tu usuario no tiene permisos para realizar esta acción.';
    case 404:
      return 'No se encontró la información solicitada.';
    case 409:
      return 'La operación entra en conflicto con los datos actuales.';
    default:
      return status >= 500
        ? 'El servidor no pudo completar la operación. Inténtalo más tarde.'
        : 'No se pudo completar la operación.';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
