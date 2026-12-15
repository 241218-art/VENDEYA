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
    { path: '/dashboard', label: 'Resumen', icon: '⌂', adminOnly: true, vendorOnly: false },
    { path: '/pos', label: 'Punto de venta', icon: '▣', adminOnly: false, vendorOnly: true },
    { path: '/productos', label: 'Productos', icon: '▤', adminOnly: true, vendorOnly: false },
    { path: '/categorias', label: 'Categorías', icon: '◫', adminOnly: true, vendorOnly: false },
    { path: '/inventario', label: 'Inventario', icon: '▥', adminOnly: true, vendorOnly: false },
    { path: '/ventas', label: 'Ventas', icon: '↗', adminOnly: false, vendorOnly: false },
    { path: '/metodos-pago', label: 'Métodos de pago', icon: '◉', adminOnly: true, vendorOnly: false },
    { path: '/vendedores', label: 'Vendedores', icon: '♙', adminOnly: true, vendorOnly: false },
    { path: '/reportes', label: 'Reportes', icon: '▥', adminOnly: true, vendorOnly: false },
    { path: '/configuracion', label: 'Configuración', icon: '⚙', adminOnly: true, vendorOnly: false }
  ];

  get navigation() {
    const isAdmin = this.auth.hasRole('ADMIN');
    const isVendor = this.auth.hasRole('VENDEDOR');
    return this.allNavigation
      .filter((item) => (!item.adminOnly || isAdmin)
        && (!item.vendorOnly || (isVendor && !isAdmin)))
      .map((item) => item.path === '/ventas' && !isAdmin
        ? { ...item, label: 'Mis ventas' }
        : item);
  }

  get homePath(): string {
    return this.auth.hasRole('ADMIN') ? '/dashboard' : '/pos';
  }
}
