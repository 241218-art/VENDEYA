import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from './auth.service';

export const roleGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const roles = route.data['roles'] as string[] | undefined;
  const forbiddenRoles = route.data['forbiddenRoles'] as string[] | undefined;
  const hasRequiredRole = !roles?.length || auth.hasAnyRole(roles);
  const hasForbiddenRole = Boolean(forbiddenRoles?.length && auth.hasAnyRole(forbiddenRoles));
  return hasRequiredRole && !hasForbiddenRole
    ? true
    : router.createUrlTree([authenticatedHomePath(auth)]);
};

export const landingGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return inject(Router).createUrlTree([authenticatedHomePath(auth)]);
};

function authenticatedHomePath(auth: AuthService): string {
  if (auth.hasRole('ADMIN')) return '/dashboard';
  if (auth.hasRole('VENDEDOR')) return '/pos';
  return '/acceso-denegado';
}
