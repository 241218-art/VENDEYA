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
      <p>Tu usuario no tiene un rol habilitado para esta sección.</p>
      <a [routerLink]="homePath" class="button button-primary">Volver a mi inicio</a>
    </main>
  `
})
export class AccessDeniedPage {
  private readonly auth = inject(AuthService);

  get homePath(): string {
    return this.auth.hasRole('ADMIN') ? '/dashboard' : '/pos';
  }
}
