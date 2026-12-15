import { WorkspaceBusinessFacade } from './workspace-business.facade';

describe('WorkspaceBusinessFacade', () => {
  const facade = new WorkspaceBusinessFacade();

  it('accepts a valid email address in business configuration', () => {
    expect(facade.validateAndNormalizeConfiguration({
      nombre: 'VendeYA',
      moneda: 'PEN',
      correo: 'hugo@example.test'
    }).error).toBeUndefined();
  });

  it.each([
    'invalid-email',
    'hugo@@example.test',
    'hugo@example.',
    'hugo @example.test',
    'x'.repeat(100_000)
  ])('rejects malformed business email addresses', (correo) => {
    expect(facade.validateAndNormalizeConfiguration({
      nombre: 'VendeYA',
      moneda: 'PEN',
      correo
    }).error).toBe('Ingresa un correo válido.');
  });
});
