import { inject, Injectable, InjectionToken } from '@angular/core';
import Keycloak from 'keycloak-js';

export type ApplicationRole = 'ADMIN' | 'VENDEDOR';
export type LoginProfile = 'admin' | 'seller';

interface VendeyaRuntimeConfig {
  apiBaseUrl?: string;
  keycloakUrl?: string;
  keycloakRealm?: string;
  keycloakClientId?: string;
}

declare global {
  interface Window {
    __VENDEYA_CONFIG__?: VendeyaRuntimeConfig;
  }
}

interface AuthKeycloakClient {
  init(options: { onLoad: 'login-required'; pkceMethod: 'S256'; checkLoginIframe: false }): Promise<boolean>;
  tokenParsed?: {
    realm_access?: { roles?: string[] };
    name?: string;
    preferred_username?: string;
    email?: string;
  };
  authenticated?: boolean;
  token?: string;
  subject?: string;
  updateToken(minValidity: number): Promise<boolean>;
  logout(options: { redirectUri: string }): Promise<void>;
}

export const AUTH_KEYCLOAK_CLIENT = new InjectionToken<AuthKeycloakClient>('AUTH_KEYCLOAK_CLIENT', {
  providedIn: 'root',
  factory: () => {
    const runtimeConfig = window.__VENDEYA_CONFIG__;
    const localKeycloakUrl = defaultKeycloakUrl(window.location);
    return new Keycloak({
      url: runtimeConfig?.keycloakUrl?.trim() || localKeycloakUrl,
      realm: runtimeConfig?.keycloakRealm?.trim() || 'pos-bodega',
      clientId: runtimeConfig?.keycloakClientId?.trim() || 'pos-bodega-frontend'
    });
  }
});

export function defaultKeycloakUrl(location: Pick<Location, 'protocol' | 'hostname' | 'origin'>): string {
  const isLocalDevelopment = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  return isLocalDevelopment
    ? `${location.protocol}//${location.hostname}:8081`
    : location.origin;
}

export function readLoginProfilePreference(cookieHeader: string): LoginProfile | null {
  const cookie = cookieHeader
    .split(';')
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith('vendeya_login_profile='));
  const value = cookie?.slice('vendeya_login_profile='.length);
  return value === 'admin' || value === 'seller' ? value : null;
}

export function loginProfileForRoles(roles: readonly string[] | undefined): LoginProfile | null {
  if (hasApplicationRole(roles, 'ADMIN')) return 'admin';
  if (hasApplicationRole(roles, 'VENDEDOR')) return 'seller';
  return null;
}

export function loginProfilePreferenceCookie(profile: LoginProfile): string {
  return `vendeya_login_profile=${profile}; path=/; SameSite=Lax`;
}

export function loginProfileMatchesRole(profile: LoginProfile | null, roles: readonly string[] | undefined): boolean {
  if (!profile) return true;
  return profile === 'admin'
    ? hasApplicationRole(roles, 'ADMIN')
    : hasApplicationRole(roles, 'VENDEDOR');
}

export function hasApplicationRole(tokenRoles: readonly string[] | undefined, role: ApplicationRole): boolean {
  const aliases = role === 'ADMIN' ? ['ADMIN', 'ADMINISTRACIÓN'] : ['VENDEDOR', 'PROVEEDOR'];
  return aliases.some((alias) => tokenRoles?.includes(alias) ?? false);
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly client = inject(AUTH_KEYCLOAK_CLIENT);
  private initialized = false;
  private refreshPromise?: Promise<string>;
  secureContextRequired = false;

  async initialize(): Promise<void> {
    let authenticated: boolean;
    try {
      authenticated = await this.client.init({
        onLoad: 'login-required',
        pkceMethod: 'S256',
        checkLoginIframe: false
      });
    } catch (error) {
      if (error instanceof Error && error.message === 'Web Crypto API is not available.') {
        this.secureContextRequired = true;
        return;
      }
      throw error;
    }
    if (!authenticated) {
      throw new Error('Keycloak no completó la autenticación requerida.');
    }
    const roles = this.client.tokenParsed?.realm_access?.roles;
    const profile = readLoginProfilePreference(document.cookie);
    if (!loginProfileMatchesRole(profile, roles)) {
      const actualProfile = loginProfileForRoles(roles);
      if (actualProfile) document.cookie = loginProfilePreferenceCookie(actualProfile);
    }
    this.initialized = true;
  }

  hasRole(role: 'ADMIN' | 'VENDEDOR'): boolean {
    return hasApplicationRole(this.client.tokenParsed?.realm_access?.roles, role);
  }

  hasRecognizedRole(): boolean {
    return this.hasRole('ADMIN') || this.hasRole('VENDEDOR');
  }

  hasAnyRole(roles: string[]): boolean {
    return roles.some((role) => role === 'ADMIN' || role === 'VENDEDOR'
      ? this.hasRole(role)
      : false);
  }

  get displayName(): string {
    const token = this.client.tokenParsed;
    return token?.['name'] ?? token?.['preferred_username'] ?? token?.['email'] ?? 'Usuario';
  }

  get subject(): string {
    return this.client.subject ?? '';
  }

  async accessToken(): Promise<string | undefined> {
    if (!this.initialized || !this.client.authenticated || !this.hasRecognizedRole()) return undefined;
    await this.client.updateToken(30);
    return this.client.token;
  }

  refreshAccessToken(): Promise<string> {
    if (!this.refreshPromise) {
      this.refreshPromise = this.updateAccessToken().finally(() => {
        this.refreshPromise = undefined;
      });
    }
    return this.refreshPromise;
  }

  private async updateAccessToken(): Promise<string> {
    if (!this.initialized || !this.client.authenticated || !this.hasRecognizedRole()) {
      throw new Error('No hay una sesión activa para renovar.');
    }
    await this.client.updateToken(-1);
    const token = this.client.token;
    if (!token) {
      throw new Error('Keycloak no devolvió un token renovado.');
    }
    return token;
  }

  logout(): void {
    const profile = loginProfileForRoles(this.client.tokenParsed?.realm_access?.roles);
    if (profile) document.cookie = loginProfilePreferenceCookie(profile);
    void this.client.logout({ redirectUri: window.location.origin });
  }

  logoutForUnassignedRole(): void {
    document.cookie = 'vendeya_login_profile=; max-age=0; path=/; SameSite=Lax';
    void this.client.logout({
      redirectUri: `${window.location.origin}/login-profile-mismatch.html`
    });
  }
}
