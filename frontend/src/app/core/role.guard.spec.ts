import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';
import { roleGuard } from './role.guard';

describe('roleGuard', () => {
  const auth = {
    hasAnyRole: vi.fn<(roles: string[]) => boolean>(),
    hasRole: vi.fn<(role: 'ADMIN' | 'VENDEDOR') => boolean>()
  };

  beforeEach(() => {
    auth.hasAnyRole.mockReset();
    auth.hasRole.mockReset().mockReturnValue(false);
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: auth },
        provideRouter([])
      ]
    });
  });

  it('allows a user whose role matches the route', () => {
    auth.hasAnyRole.mockReturnValue(true);

    expect(guardFor(['ADMIN'])).toBe(true);
    expect(auth.hasAnyRole).toHaveBeenCalledWith(['ADMIN']);
  });

  it('redirects a user without the required role', () => {
    auth.hasAnyRole.mockReturnValue(false);
    auth.hasRole.mockReturnValue(true);

    const result = guardFor(['ADMIN']);

    expect(result).toEqual(TestBed.inject(Router).createUrlTree(['/dashboard']));
  });

  it('redirects ADMIN away from a forbidden route even when the token also contains VENDEDOR', () => {
    auth.hasAnyRole.mockReturnValue(true);
    auth.hasRole.mockReturnValue(true);

    const result = guardFor(['VENDEDOR'], ['ADMIN']);

    expect(result).toEqual(TestBed.inject(Router).createUrlTree(['/dashboard']));
    expect(auth.hasAnyRole).toHaveBeenNthCalledWith(1, ['VENDEDOR']);
    expect(auth.hasAnyRole).toHaveBeenNthCalledWith(2, ['ADMIN']);
  });

  it('redirects a VENDEDOR away from an administrator-only route to the POS', () => {
    auth.hasAnyRole.mockReturnValue(false);
    auth.hasRole.mockImplementation((role) => role === 'VENDEDOR');

    const result = guardFor(['ADMIN']);

    expect(result).toEqual(TestBed.inject(Router).createUrlTree(['/pos']));
  });

  it('uses the access-denied page when no application role is present', () => {
    auth.hasAnyRole.mockReturnValue(false);

    const result = guardFor(['ADMIN']);

    expect(result).toEqual(TestBed.inject(Router).createUrlTree(['/acceso-denegado']));
  });

  it('allows VENDEDOR when ADMIN is not present', () => {
    auth.hasAnyRole.mockImplementation((roles) => roles.includes('VENDEDOR'));

    expect(guardFor(['VENDEDOR'], ['ADMIN'])).toBe(true);
  });

  function guardFor(roles: string[], forbiddenRoles?: string[]) {
    const route = { data: { roles, forbiddenRoles } } as unknown as ActivatedRouteSnapshot;
    return TestBed.runInInjectionContext(() => roleGuard(route, {} as RouterStateSnapshot));
  }
});
