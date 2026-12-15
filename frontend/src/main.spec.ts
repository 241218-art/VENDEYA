import { vi } from 'vitest';
import { appConfig } from './app/app.config';
import { App } from './app/app';

const mocks = vi.hoisted(() => ({
  bootstrapApplication: vi.fn().mockResolvedValue(undefined)
}));

vi.mock('@angular/platform-browser', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@angular/platform-browser')>();
  return {
    ...actual,
    bootstrapApplication: mocks.bootstrapApplication
  };
});

describe('application bootstrap', () => {
  it('starts the app with its configured providers', async () => {
    await import('./main');

    expect(mocks.bootstrapApplication).toHaveBeenCalledWith(App, appConfig);
  });

  it('reports bootstrap failures', async () => {
    vi.resetModules();
    const error = new Error('bootstrap failed');
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mocks.bootstrapApplication.mockRejectedValueOnce(error);

    await import('./main');
    await vi.waitFor(() => expect(errorSpy).toHaveBeenCalledWith(error));

    errorSpy.mockRestore();
  });
});
