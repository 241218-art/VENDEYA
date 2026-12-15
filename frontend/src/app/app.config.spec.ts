import { createApplication } from '@angular/platform-browser';
import { vi } from 'vitest';
import { appConfig } from './app.config';
import { AUTH_KEYCLOAK_CLIENT } from './core/auth.service';

describe('appConfig', () => {
  it('initializes authentication before the application starts', async () => {
    const client = {
      init: vi.fn().mockResolvedValue(true),
      tokenParsed: { realm_access: { roles: ['ADMIN'] } },
      updateToken: vi.fn(),
      logout: vi.fn()
    };
    const application = await createApplication({
      providers: [
        ...appConfig.providers,
        { provide: AUTH_KEYCLOAK_CLIENT, useValue: client }
      ]
    });
    try {
      expect(client.init).toHaveBeenCalledWith({
        onLoad: 'login-required',
        pkceMethod: 'S256',
        checkLoginIframe: false
      });
    } finally {
      application.destroy();
    }
  });
});
