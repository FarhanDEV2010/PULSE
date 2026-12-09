// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { ConfigEnv, UserConfig } from 'vite';
import config from '../vite.config';

const configure = config as (env: ConfigEnv) => UserConfig;
describe('build targets', () => {
  it('uses the project base and refuses .env and VITE_* exposure in Pages mode', () => {
    const pages = configure({ mode: 'pages', command: 'build' });
    expect(pages.base).toBe('/PULSE/');
    expect(pages.envDir).toBe(false);
    expect(pages.envPrefix).toEqual([]);
    expect(pages.build?.sourcemap).toBe(false);
  });

  it('preserves the root base and local API proxy for full-workspace mode', () => {
    const local = configure({ mode: 'production', command: 'build' });
    expect(local.base).toBe('/');
    expect(local.envDir).toBeUndefined();
    expect(local.envPrefix).toBe('VITE_');
    expect(local.server?.proxy?.['/api/v1']).toBe('http://localhost:8000');
  });
});
