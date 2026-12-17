import { HttpErrorResponse, HttpHandlerFn, HttpRequest } from '@angular/common/http';
import { firstValueFrom, throwError } from 'rxjs';
import { httpErrorInterceptor } from './http-error.interceptor';

describe('httpErrorInterceptor', () => {
  it.each([
    [0, 'No se pudo conectar con el servidor. Verifica tu conexión e inténtalo de nuevo.'],
    [400, 'Revisa los datos ingresados e inténtalo de nuevo.'],
    [401, 'La sesión expiró. Inicia sesión nuevamente.'],
    [404, 'No se encontró la información solicitada.'],
    [409, 'La operación entra en conflicto con los datos actuales.'],
    [500, 'El servidor no pudo completar la operación. Inténtalo más tarde.'],
    [418, 'No se pudo completar la operación.']
  ])('provides a fallback message for HTTP %i', async (status, message) => {
    const next: HttpHandlerFn = () => throwError(() => new HttpErrorResponse({ status }));

    await expect(
      firstValueFrom(httpErrorInterceptor(new HttpRequest('GET', '/api/productos'), next))
    ).rejects.toMatchObject({ status, error: { message } });
  });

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

  it('uses the fallback for non-object or blank backend details', async () => {
    const errors = [
      new HttpErrorResponse({ status: 400, error: ['invalid'] }),
      new HttpErrorResponse({ status: 400, error: { message: '   ' } })
    ];

    for (const error of errors) {
      await expect(
        firstValueFrom(httpErrorInterceptor(
          new HttpRequest('GET', '/api/productos'),
          () => throwError(() => error)
        ))
      ).rejects.toMatchObject({
        status: 400,
        error: { message: 'Revisa los datos ingresados e inténtalo de nuevo.' }
      });
    }
  });

  it('passes through non-HTTP errors unchanged', async () => {
    const error = new Error('unexpected');

    await expect(
      firstValueFrom(httpErrorInterceptor(
        new HttpRequest('GET', '/api/productos'),
        () => throwError(() => error)
      ))
    ).rejects.toBe(error);
  });
});
