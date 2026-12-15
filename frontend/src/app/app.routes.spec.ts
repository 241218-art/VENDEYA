import { routes } from './app.routes';
import { roleGuard } from './core/role.guard';

describe('application routes', () => {
  it('restricts the point-of-sale route to sellers and denies administrators', () => {
    const posRoute = routes.find(({ path }) => path === 'pos');

    expect(posRoute?.canActivate).toContain(roleGuard);
    expect(posRoute?.data).toEqual({
      section: 'pos',
      roles: ['VENDEDOR'],
      forbiddenRoles: ['ADMIN']
    });
  });

  it('uses the guarded landing route as the wildcard fallback', () => {
    expect(routes.at(-1)).toMatchObject({
      path: '**',
      pathMatch: 'full',
      canActivate: routes[0].canActivate
    });
  });
});
