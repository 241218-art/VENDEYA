import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { AuthService } from './core/auth.service';
import { App } from './app';

describe('App', () => {
  const auth = {
    displayName: 'Ada Lovelace',
    hasRole: vi.fn<(role: 'ADMIN' | 'VENDEDOR') => boolean>(() => false),
    logout: vi.fn()
  };

  beforeEach(async () => {
    auth.hasRole.mockReset().mockReturnValue(false);
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth }
      ],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render title', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('VendeYA');
  });

  it('should show the authenticated seller identity in the sidebar', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const sidebarUser = fixture.nativeElement.querySelector('.user-chip') as HTMLElement;

    expect(sidebarUser.querySelector('.avatar')?.textContent?.trim()).toBe('AL');
    expect(sidebarUser.querySelector('strong')?.textContent?.trim()).toBe('Ada Lovelace');
    expect(sidebarUser.querySelector('small')?.textContent?.trim()).toBe('Vendedor');
  });

  it('does not show POS navigation to ADMIN even if ADMIN also has VENDEDOR', async () => {
    auth.hasRole.mockReturnValue(true);
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();

    const links = fixture.nativeElement.querySelectorAll('a.nav-item') as NodeListOf<HTMLAnchorElement>;
    const paths = Array.from(links, (link) => link.getAttribute('href'));

    expect(paths).not.toContain('/pos');
    expect(paths).toContain('/ventas');
    fixture.destroy();
  });
});
