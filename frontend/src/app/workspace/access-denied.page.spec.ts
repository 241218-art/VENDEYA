import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { AuthService } from '../core/auth.service';
import { AccessDeniedPage } from './access-denied.page';

describe('AccessDeniedPage', () => {
  const auth = {
    hasRole: vi.fn<(role: 'ADMIN' | 'VENDEDOR') => boolean>(() => false)
  };

  beforeEach(async () => {
    auth.hasRole.mockReset().mockReturnValue(false);
    await TestBed.configureTestingModule({
      imports: [AccessDeniedPage],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth }
      ]
    }).compileComponents();
  });

  it('selects the dashboard for administrators and the POS for other users', () => {
    const fixture = TestBed.createComponent(AccessDeniedPage);

    expect(fixture.componentInstance.homePath).toBe('/pos');

    auth.hasRole.mockReturnValue(true);

    expect(fixture.componentInstance.homePath).toBe('/dashboard');
  });
});
