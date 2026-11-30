import { Component } from '@angular/core';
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
      <a routerLink="/dashboard" class="button button-primary">Volver al resumen</a>
    </main>
  `
})
export class AccessDeniedPage {
}
