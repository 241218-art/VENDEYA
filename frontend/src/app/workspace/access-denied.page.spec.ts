import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { AuthService } from '../core/auth.service';
import { AccessDeniedPage } from './access-denied.page';

describe('AccessDeniedPage', () => {
  const auth = {
    hasRole: vi.fn<(role: 'ADMIN' | 'VENDEDOR') => boolean>(() => false),
    hasRecognizedRole: vi.fn<() => boolean>(() => false),
    logoutForUnassignedRole: vi.fn()
  };

  beforeEach(async () => {
    auth.hasRole.mockReset().mockReturnValue(false);
    auth.hasRecognizedRole.mockReset().mockReturnValue(false);
    auth.logoutForUnassignedRole.mockReset();
    await TestBed.configureTestingModule({
      imports: [AccessDeniedPage],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth }
      ]
    }).compileComponents();
  });

  it('shows the missing-role explanation and logout action when no application role is assigned', () => {
    const fixture = TestBed.createComponent(AccessDeniedPage);
    fixture.detectChanges();

    expect(fixture.componentInstance.homePath).toBeNull();
    expect(fixture.componentInstance.message).toContain('no tiene asignado el rol ADMIN ni VENDEDOR');
    expect(fixture.nativeElement.textContent).toContain('Cerrar sesión y volver al inicio de sesión');

    fixture.nativeElement.querySelector('button').click();
    expect(auth.logoutForUnassignedRole).toHaveBeenCalledOnce();
  });

  it('returns administrators and sellers to their permitted home route', () => {
    const fixture = TestBed.createComponent(AccessDeniedPage);

    auth.hasRole.mockReturnValue(true);
    auth.hasRecognizedRole.mockReturnValue(true);

    expect(fixture.componentInstance.homePath).toBe('/dashboard');

    auth.hasRole.mockImplementation((role) => role === 'VENDEDOR');
    expect(fixture.componentInstance.homePath).toBe('/pos');
    expect(fixture.componentInstance.message).toContain('no tiene permisos para acceder');
  });
});
