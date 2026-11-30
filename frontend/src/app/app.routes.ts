import { Routes } from '@angular/router';
import { WorkspacePage } from './workspace/workspace.page';
import { roleGuard } from './core/role.guard';
import { AccessDeniedPage } from './workspace/access-denied.page';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  { path: 'dashboard', component: WorkspacePage, canActivate: [roleGuard], data: { section: 'dashboard', roles: ['ADMIN', 'VENDEDOR'] } },
  { path: 'pos', component: WorkspacePage, canActivate: [roleGuard], data: { section: 'pos', roles: ['ADMIN', 'VENDEDOR'] } },
  { path: 'productos', component: WorkspacePage, canActivate: [roleGuard], data: { section: 'productos', roles: ['ADMIN'] } },
  { path: 'categorias', component: WorkspacePage, canActivate: [roleGuard], data: { section: 'categorias', roles: ['ADMIN'] } },
  { path: 'inventario', component: WorkspacePage, canActivate: [roleGuard], data: { section: 'inventario', roles: ['ADMIN'] } },
  { path: 'ventas', component: WorkspacePage, canActivate: [roleGuard], data: { section: 'ventas', roles: ['ADMIN', 'VENDEDOR'] } },
  { path: 'metodos-pago', component: WorkspacePage, canActivate: [roleGuard], data: { section: 'metodos-pago', roles: ['ADMIN'] } },
  { path: 'vendedores', component: WorkspacePage, canActivate: [roleGuard], data: { section: 'vendedores', roles: ['ADMIN'] } },
  { path: 'reportes', component: WorkspacePage, canActivate: [roleGuard], data: { section: 'reportes', roles: ['ADMIN'] } },
  { path: 'configuracion', component: WorkspacePage, canActivate: [roleGuard], data: { section: 'configuracion', roles: ['ADMIN'] } },
  { path: 'acceso-denegado', component: AccessDeniedPage },
  { path: '**', redirectTo: 'dashboard' }
];
