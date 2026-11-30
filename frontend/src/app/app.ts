import { CommonModule, DatePipe } from '@angular/common';
import { Component } from '@angular/core';
import { inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';

@Component({
  selector: 'app-root',
  imports: [CommonModule, DatePipe, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  readonly auth = inject(AuthService);
  readonly today = new Date();
  private readonly allNavigation = [
    { path: '/dashboard', label: 'Resumen', icon: '⌂', adminOnly: false },
    { path: '/pos', label: 'Punto de venta', icon: '▣', adminOnly: false },
    { path: '/productos', label: 'Productos', icon: '▤', adminOnly: true },
    { path: '/categorias', label: 'Categorías', icon: '◫', adminOnly: true },
    { path: '/inventario', label: 'Inventario', icon: '▥', adminOnly: true },
    { path: '/ventas', label: 'Ventas', icon: '↗', adminOnly: false },
    { path: '/metodos-pago', label: 'Métodos de pago', icon: '◉', adminOnly: true },
    { path: '/vendedores', label: 'Vendedores', icon: '♙', adminOnly: true },
    { path: '/reportes', label: 'Reportes', icon: '▥', adminOnly: true },
    { path: '/configuracion', label: 'Configuración', icon: '⚙', adminOnly: true }
  ];

  get navigation() {
    return this.allNavigation.filter((item) => !item.adminOnly || this.auth.hasRole('ADMIN'));
  }
}
