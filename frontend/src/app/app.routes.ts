import { Routes } from '@angular/router';
import { WorkspacePage } from './workspace/workspace.page';
import { landingGuard, roleGuard } from './core/role.guard';
import { AccessDeniedPage } from './workspace/access-denied.page';
import { ReportesPage } from './reportes/reportes.page';

export const routes: Routes = [
  { path: '', pathMatch: 'full', canActivate: [landingGuard], component: WorkspacePage },
  { path: 'dashboard', component: WorkspacePage, canActivate: [roleGuard], data: { section: 'dashboard', roles: ['ADMIN'] } },
  { path: 'pos', component: WorkspacePage, canActivate: [roleGuard], data: { section: 'pos', roles: ['VENDEDOR'], forbiddenRoles: ['ADMIN'] } },
  { path: 'productos', component: WorkspacePage, canActivate: [roleGuard], data: { section: 'productos', roles: ['ADMIN'] } },
  { path: 'categorias', component: WorkspacePage, canActivate: [roleGuard], data: { section: 'categorias', roles: ['ADMIN'] } },
  { path: 'inventario', component: WorkspacePage, canActivate: [roleGuard], data: { section: 'inventario', roles: ['ADMIN'] } },
  { path: 'ventas', component: WorkspacePage, canActivate: [roleGuard], data: { section: 'ventas', roles: ['ADMIN', 'VENDEDOR'] } },
  { path: 'metodos-pago', component: WorkspacePage, canActivate: [roleGuard], data: { section: 'metodos-pago', roles: ['ADMIN'] } },
  { path: 'vendedores', component: WorkspacePage, canActivate: [roleGuard], data: { section: 'vendedores', roles: ['ADMIN'] } },
  { path: 'reportes', component: ReportesPage, canActivate: [roleGuard], data: { roles: ['ADMIN'] } },
  { path: 'configuracion', component: WorkspacePage, canActivate: [roleGuard], data: { section: 'configuracion', roles: ['ADMIN'] } },
  { path: 'acceso-denegado', component: AccessDeniedPage },
  { path: '**', pathMatch: 'full', canActivate: [landingGuard], component: WorkspacePage }
];
