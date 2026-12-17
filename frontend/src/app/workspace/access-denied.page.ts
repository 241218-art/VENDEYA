import { Component, inject } from '@angular/core';
import { AuthService } from '../core/auth.service';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-access-denied',
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="denied-page">
      <span class="denied-code">403</span>
      <h1>Acceso no autorizado</h1>
      <p>{{ message }}</p>
      @if (homePath; as path) {
        <a [routerLink]="path" class="button button-primary">Volver a mi inicio</a>
      } @else {
        <button type="button" class="button button-primary" (click)="logoutWithoutRole()">
          Cerrar sesión y volver al inicio de sesión
        </button>
      }
    </main>
  `
})
export class AccessDeniedPage {
  private readonly auth = inject(AuthService);

  get homePath(): string | null {
    if (this.auth.hasRole('ADMIN')) return '/dashboard';
    if (this.auth.hasRole('VENDEDOR')) return '/pos';
    return null;
  }

  get message(): string {
    return this.auth.hasRecognizedRole()
      ? 'Tu cuenta no tiene permisos para acceder a esta sección.'
      : 'Tu cuenta inició sesión, pero no tiene asignado el rol ADMIN ni VENDEDOR. Solicita al administrador que revise tus permisos.';
  }

  logoutWithoutRole(): void {
    this.auth.logoutForUnassignedRole();
  }
}
