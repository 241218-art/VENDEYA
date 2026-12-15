import { HttpErrorResponse, HttpHandlerFn, HttpRequest } from '@angular/common/http';
import { firstValueFrom, throwError } from 'rxjs';
import { httpErrorInterceptor } from './http-error.interceptor';

describe('httpErrorInterceptor', () => {
  it('uses a clear message for a forbidden API response', async () => {
    const next: HttpHandlerFn = () => throwError(() => new HttpErrorResponse({
      status: 403,
      error: {}
    }));

    await expect(
      firstValueFrom(httpErrorInterceptor(new HttpRequest('GET', '/api/productos'), next))
    ).rejects.toMatchObject({
      status: 403,
      error: { message: 'Tu usuario no tiene permisos para realizar esta acción.' }
    });
  });

  it('preserves a useful message returned by the backend', async () => {
    const next: HttpHandlerFn = () => throwError(() => new HttpErrorResponse({
      status: 409,
      error: { message: 'El código ya está registrado.' }
    }));

    await expect(
      firstValueFrom(httpErrorInterceptor(new HttpRequest('POST', '/api/productos', null), next))
    ).rejects.toMatchObject({
      status: 409,
      error: { message: 'El código ya está registrado.' }
    });
  });
});
