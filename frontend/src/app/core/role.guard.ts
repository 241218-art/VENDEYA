import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from './auth.service';

export const roleGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const roles = route.data['roles'] as string[] | undefined;
  return !roles?.length || auth.hasAnyRole(roles)
    ? true
    : inject(Router).createUrlTree(['/acceso-denegado']);
};
