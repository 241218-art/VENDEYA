import { Injectable } from '@angular/core';
import Keycloak from 'keycloak-js';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly client = new Keycloak({
    url: `${window.location.protocol}//${window.location.hostname}:8081`,
    realm: 'pos-bodega',
    clientId: 'pos-bodega-frontend'
  });
  private initialized = false;

  async initialize(): Promise<void> {
    const authenticated = await this.client.init({
      onLoad: 'login-required',
      pkceMethod: 'S256',
      checkLoginIframe: false
    });
    if (!authenticated) {
      throw new Error('Keycloak no completó la autenticación requerida.');
    }
    this.initialized = true;
  }

  hasRole(role: 'ADMIN' | 'VENDEDOR'): boolean {
    return this.client.tokenParsed?.realm_access?.roles?.includes(role) ?? false;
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
    if (!this.initialized || !this.client.authenticated) return undefined;
    await this.client.updateToken(30);
    return this.client.token;
  }

  logout(): void {
    void this.client.logout({ redirectUri: window.location.origin });
  }
}
