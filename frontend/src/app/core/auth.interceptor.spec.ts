import { HttpErrorResponse, HttpHandlerFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  const auth = {
    accessToken: vi.fn<() => Promise<string | undefined>>(),
    refreshAccessToken: vi.fn<() => Promise<string>>(),
    logout: vi.fn()
  };

  beforeEach(() => {
    auth.accessToken.mockReset().mockResolvedValue('old-token');
    auth.refreshAccessToken.mockReset().mockResolvedValue('new-token');
    auth.logout.mockReset();
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: auth }]
    });
  });

  it('renews after a 401 and retries the API request only once', async () => {
    const sent: HttpRequest<unknown>[] = [];
    const next: HttpHandlerFn = (request) => {
      sent.push(request);
      return sent.length === 1
        ? throwError(() => new HttpErrorResponse({ status: 401 }))
        : of(new HttpResponse({ body: 'ok' }));
    };

    const response = await firstValueFrom(runInterceptor(new HttpRequest('GET', '/api/ventas'), next));

    expect(response instanceof HttpResponse && response.body).toBe('ok');
    expect(sent).toHaveLength(2);
    expect(sent[0].headers.get('Authorization')).toBe('Bearer old-token');
    expect(sent[1].headers.get('Authorization')).toBe('Bearer new-token');
    expect(auth.refreshAccessToken).toHaveBeenCalledOnce();
    expect(auth.logout).not.toHaveBeenCalled();
  });

  it('closes the Keycloak session when refreshing the token fails', async () => {
    const refreshError = new Error('refresh failed');
    auth.refreshAccessToken.mockRejectedValue(refreshError);
    const next: HttpHandlerFn = () => throwError(() => new HttpErrorResponse({ status: 401 }));

    await expect(
      firstValueFrom(runInterceptor(new HttpRequest('GET', '/api/ventas'), next))
    ).rejects.toBe(refreshError);

    expect(auth.logout).toHaveBeenCalledOnce();
  });

  it('does not retry again when the renewed token is also rejected', async () => {
    let requestCount = 0;
    const next: HttpHandlerFn = () => {
      requestCount += 1;
      return throwError(() => new HttpErrorResponse({ status: 401 }));
    };

    await expect(
      firstValueFrom(runInterceptor(new HttpRequest('GET', '/api/ventas'), next))
    ).rejects.toMatchObject({ status: 401 });

    expect(requestCount).toBe(2);
    expect(auth.refreshAccessToken).toHaveBeenCalledOnce();
    expect(auth.logout).toHaveBeenCalledOnce();
  });

  it('does not refresh or log out for a 403 authorization response', async () => {
    const next: HttpHandlerFn = () => throwError(() => new HttpErrorResponse({ status: 403 }));

    await expect(
      firstValueFrom(runInterceptor(new HttpRequest('GET', '/api/categorias'), next))
    ).rejects.toMatchObject({ status: 403 });

    expect(auth.refreshAccessToken).not.toHaveBeenCalled();
    expect(auth.logout).not.toHaveBeenCalled();
  });

  it('does not retry a request outside the API origin', async () => {
    const next: HttpHandlerFn = () => of(new HttpResponse({ body: 'ok' }));

    await firstValueFrom(runInterceptor(
      new HttpRequest('GET', 'https://other.example/api/ventas'),
      next
    ));

    expect(auth.accessToken).not.toHaveBeenCalled();
    expect(auth.refreshAccessToken).not.toHaveBeenCalled();
  });

  function runInterceptor(request: HttpRequest<unknown>, next: HttpHandlerFn) {
    return TestBed.runInInjectionContext(() => authInterceptor(request, next));
  }
});
