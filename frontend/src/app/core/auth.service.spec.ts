import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import {
  AUTH_KEYCLOAK_CLIENT,
  AuthService,
  defaultKeycloakUrl,
  hasApplicationRole,
  loginProfileForRoles,
  loginProfileMatchesRole,
  loginProfilePreferenceCookie,
  readLoginProfilePreference
} from './auth.service';

describe('AuthService', () => {
  const client = {
    init: vi.fn(() => Promise.resolve(true)),
    tokenParsed: undefined as {
      realm_access?: { roles?: string[] };
      name?: string;
      preferred_username?: string;
      email?: string;
    } | undefined,
    authenticated: false,
    token: undefined as string | undefined,
    subject: undefined as string | undefined,
    updateToken: vi.fn(() => Promise.resolve(true)),
    logout: vi.fn()
  };

  beforeEach(() => {
    client.init.mockReset().mockResolvedValue(true);
    client.updateToken.mockReset().mockResolvedValue(true);
    client.logout.mockReset();
    client.tokenParsed = undefined;
    client.authenticated = false;
    client.token = undefined;
    client.subject = undefined;
    document.cookie = 'vendeya_login_profile=; max-age=0; path=/';
    TestBed.configureTestingModule({
      providers: [AuthService, { provide: AUTH_KEYCLOAK_CLIENT, useValue: client }]
    });
  });

  it('initializes the authenticated client and exposes identity and roles', async () => {
    client.tokenParsed = {
      name: 'Ada Lovelace',
      realm_access: { roles: ['ADMIN'] }
    };
    client.authenticated = true;
    client.token = 'access-token';
    client.subject = 'user-1';
    const service = TestBed.inject(AuthService);

    await service.initialize();

    expect(client.init).toHaveBeenCalledWith({
      onLoad: 'login-required',
      pkceMethod: 'S256',
      checkLoginIframe: false
    });
    expect(service.displayName).toBe('Ada Lovelace');
    expect(service.subject).toBe('user-1');
    expect(service.hasRole('ADMIN')).toBe(true);
    expect(service.hasAnyRole(['UNKNOWN', 'ADMIN'])).toBe(true);
    expect(await service.accessToken()).toBe('access-token');
    expect(client.updateToken).toHaveBeenCalledWith(30);
  });

  it('rejects failed authentication and does not expose a token before initialization', async () => {
    const service = TestBed.inject(AuthService);
    client.init.mockResolvedValue(false);

    await expect(service.initialize()).rejects.toThrow('Keycloak no completó la autenticación requerida.');
    await expect(service.accessToken()).resolves.toBeUndefined();
    await expect(service.refreshAccessToken()).rejects.toThrow('No hay una sesión activa para renovar.');
  });

  it('shows a secure-context notice when Keycloak PKCE requires unavailable Web Crypto', async () => {
    const service = TestBed.inject(AuthService);
    client.init.mockRejectedValue(new Error('Web Crypto API is not available.'));

    await service.initialize();

    expect(service.secureContextRequired).toBe(true);
    expect(await service.accessToken()).toBeUndefined();
  });

  it('does not expose or refresh a token when the authenticated account has no VendeYA role', async () => {
    client.tokenParsed = { realm_access: { roles: ['UNRELATED'] } };
    client.authenticated = true;
    client.token = 'unassigned-role-token';
    const service = TestBed.inject(AuthService);

    await service.initialize();

    expect(service.hasRecognizedRole()).toBe(false);
    await expect(service.accessToken()).resolves.toBeUndefined();
    await expect(service.refreshAccessToken()).rejects.toThrow('No hay una sesión activa para renovar.');
    expect(client.updateToken).not.toHaveBeenCalled();
  });

  it('logs out an account without a recognized role and returns to the access information page', () => {
    client.tokenParsed = { realm_access: { roles: ['UNRELATED'] } };
    const service = TestBed.inject(AuthService);

    service.logoutForUnassignedRole();

    expect(document.cookie).not.toContain('vendeya_login_profile=');
    expect(client.logout).toHaveBeenCalledWith({
      redirectUri: `${window.location.origin}/login-profile-mismatch.html`
    });
  });

  it('synchronizes a stale login profile instead of logging out the authenticated role', async () => {
    document.cookie = 'vendeya_login_profile=seller; path=/';
    client.tokenParsed = { realm_access: { roles: ['ADMIN'] } };
    client.authenticated = true;
    client.token = 'admin-token';
    const service = TestBed.inject(AuthService);

    await service.initialize();

    expect(document.cookie).toContain('vendeya_login_profile=admin');
    expect(client.logout).not.toHaveBeenCalled();
    await expect(service.accessToken()).resolves.toBe('admin-token');
  });

  it('shares a refresh request, handles missing refreshed tokens, and persists the actual profile on logout', async () => {
    client.tokenParsed = {
      preferred_username: 'ada',
      realm_access: { roles: ['VENDEDOR'] }
    };
    client.authenticated = true;
    client.token = 'refreshed-token';
    const service = TestBed.inject(AuthService);
    await service.initialize();

    expect(service.displayName).toBe('ada');
    const first = service.refreshAccessToken();
    const second = service.refreshAccessToken();
    expect(first).toBe(second);
    await expect(first).resolves.toBe('refreshed-token');
    expect(client.updateToken).toHaveBeenCalledWith(-1);

    client.token = undefined;
    await expect(service.refreshAccessToken()).rejects.toThrow('Keycloak no devolvió un token renovado.');
    service.logout();
    expect(document.cookie).toContain('vendeya_login_profile=seller');
    expect(client.logout).toHaveBeenLastCalledWith({ redirectUri: window.location.origin });
  });

  it('falls back to email and then a generic display name', () => {
    const service = TestBed.inject(AuthService);
    client.tokenParsed = { email: 'ada@example.test' };
    expect(service.displayName).toBe('ada@example.test');
    client.tokenParsed = undefined;
    expect(service.displayName).toBe('Usuario');
  });
});

describe('hasApplicationRole', () => {
  it('recognizes the current canonical realm roles', () => {
    expect(hasApplicationRole(['ADMIN'], 'ADMIN')).toBe(true);
    expect(hasApplicationRole(['VENDEDOR'], 'VENDEDOR')).toBe(true);
  });

  describe('defaultKeycloakUrl', () => {
    it('uses the local Keycloak development port only on local hosts', () => {
      expect(defaultKeycloakUrl({
        protocol: 'http:',
        hostname: 'localhost',
        origin: 'http://localhost:4200'
      })).toBe('http://localhost:8081');
      expect(defaultKeycloakUrl({
        protocol: 'http:',
        hostname: '57.156.62.194',
        origin: 'http://57.156.62.194'
      })).toBe('http://57.156.62.194');
    });
  });

  describe('login profile preference', () => {
    it('reads the profile preference shared by the Keycloak login page', () => {
      expect(readLoginProfilePreference('other=value; vendeya_login_profile=admin')).toBe('admin');
      expect(readLoginProfilePreference('vendeya_login_profile=seller')).toBe('seller');
      expect(readLoginProfilePreference('vendeya_login_profile=unknown')).toBeNull();
    });

    it('requires the actual realm role selected in the login flow', () => {
      expect(loginProfileMatchesRole('admin', ['VENDEDOR'])).toBe(false);
      expect(loginProfileMatchesRole('admin', ['ADMIN'])).toBe(true);
      expect(loginProfileMatchesRole('seller', ['VENDEDOR'])).toBe(true);
      expect(loginProfileMatchesRole('seller', ['ADMIN'])).toBe(false);
    });

    it('derives and persists the profile from the authenticated realm role', () => {
      expect(loginProfileForRoles(['ADMIN'])).toBe('admin');
      expect(loginProfileForRoles(['PROVEEDOR'])).toBe('seller');
      expect(loginProfileForRoles(['VENDEDOR', 'ADMIN'])).toBe('admin');
      expect(loginProfileForRoles(['UNRELATED'])).toBeNull();
      expect(loginProfilePreferenceCookie('admin')).toBe('vendeya_login_profile=admin; path=/; SameSite=Lax');
    });
  });

  it('maps the existing Spanish realm roles to the same application permissions', () => {
    expect(hasApplicationRole(['ADMINISTRACIÓN'], 'ADMIN')).toBe(true);
    expect(hasApplicationRole(['PROVEEDOR'], 'VENDEDOR')).toBe(true);
  });

  it('does not treat a vendor role as administrator access', () => {
    expect(hasApplicationRole(['PROVEEDOR'], 'ADMIN')).toBe(false);
    expect(hasApplicationRole(['ADMINISTRACIÓN'], 'VENDEDOR')).toBe(false);
  });
});
