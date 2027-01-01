import { describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env.js';

const production = { NODE_ENV: 'production', TURSO_DATABASE_URL: 'libsql://example.turso.io', TURSO_AUTH_TOKEN: 'test', APP_URL: 'https://pawket.test/' };

describe('settings', () => {
  it('uses a local database and trusts no proxy in development', () => {
    const env = loadEnv({ TURSO_DATABASE_URL: '', TURSO_AUTH_TOKEN: '', TRUST_PROXY_HOPS: '' });
    expect(env).toMatchObject({ isProduction: false, port: 3000, trustProxyHops: 0 });
    expect(env.databaseUrl).toMatch(/^file:.*\/server\/local\.db$/);
  });

  it('trusts one proxy in production', () => {
    expect(loadEnv(production)).toMatchObject({ isProduction: true, trustProxyHops: 1 });
  });

  it('refuses to start in production without Turso', () => {
    expect(() => loadEnv({ ...production, TURSO_DATABASE_URL: '' })).toThrow(/required in production/);
    expect(() => loadEnv({ ...production, TURSO_AUTH_TOKEN: '' })).toThrow(/required in production/);
  });

  it('needs the https address of the site in production, for reset links', () => {
    expect(loadEnv(production).appUrl).toBe('https://pawket.test');
    expect(loadEnv({}).appUrl).toBe('http://localhost:5173');
    for (const APP_URL of ['', 'http://pawket.test']) expect(() => loadEnv({ ...production, APP_URL })).toThrow(/APP_URL/);
  });

  it.each(['true', '-1', '1.5'])('refuses TRUST_PROXY_HOPS=%s', (value) => {
    expect(() => loadEnv({ TRUST_PROXY_HOPS: value })).toThrow(/whole number/);
  });
});
