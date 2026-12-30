import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import express from 'express';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { AppError, errorHandler } from '../src/middleware/errors.js';
import { addUser, createTestDatabase } from './helpers.js';

let database;
beforeAll(async () => {
  database = await createTestDatabase();
});
afterAll(() => database.close());
afterEach(() => vi.restoreAllMocks());

const app = (options) => createApp({ db: database.db, clientBuild: 'no-build-here', ...options });

describe('server', () => {
  it('reports that it is healthy', async () => {
    const response = await request(app()).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('reports a database problem without showing details', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const db = { run: () => Promise.reject(new Error('secret-host refused')) };
    const response = await request(app({ db })).get('/api/health');
    expect(response.status).toBe(503);
    expect(response.text).not.toContain('secret-host');
  });

  it('answers unknown API routes with a JSON error', async () => {
    const response = await request(app()).get('/api/nothing');
    expect(response.status).toBe(404);
    expect(response.body.error).toEqual(expect.any(String));
  });

  it('refuses broken JSON and very large requests', async () => {
    const send = (body) => request(app()).post('/api/nothing').set('Content-Type', 'application/json').send(body);
    expect((await send('{oops')).status).toBe(400);
    expect((await send(JSON.stringify({ text: 'x'.repeat(30_000) }))).status).toBe(413);
  });

  it('sends security headers and hides the framework', async () => {
    const { headers } = await request(app()).get('/api/health');
    expect(headers['content-security-policy']).toContain("default-src 'self'");
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-powered-by']).toBeUndefined();
  });

  it.each([
    [0, '127.0.0.1'],
    [1, '2.2.2.2'],
  ])('with %i trusted proxies, does not believe a faked address', async (trustProxyHops, expected) => {
    const probe = express();
    probe.set('trust proxy', app({ trustProxyHops }).get('trust proxy'));
    probe.get('/', (req, res) => res.json({ ip: req.ip.replace('::ffff:', '') }));
    // The player sends 1.1.1.1; the proxy adds the real address, 2.2.2.2.
    const { body } = await request(probe).get('/').set('X-Forwarded-For', '1.1.1.1, 2.2.2.2');
    expect(body.ip).toBe(expected);
  });

  it('serves the built client, and its page for client routes, but not for the API', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'pawket-client-'));
    await writeFile(join(folder, 'index.html'), '<title>Pawket</title>');
    const built = app({ clientBuild: folder });
    expect((await request(built).get('/')).text).toContain('Pawket');
    expect((await request(built).get('/games/1/dashboard')).text).toContain('Pawket');
    expect((await request(built).get('/api/nothing')).type).toBe('application/json');
    await rm(folder, { recursive: true, force: true });
  });
});

describe('errors', () => {
  const failing = (error) => {
    const server = express();
    server.get('/', async () => {
      throw typeof error === 'function' ? await error() : error;
    });
    server.use(errorHandler);
    return server;
  };

  it('shows the message of an AppError', async () => {
    const response = await request(failing(new AppError(409, 'You already chose.'))).get('/');
    expect(response.status).toBe(409);
    expect(response.body).toEqual({ error: 'You already chose.' });
  });

  it('never shows or logs private values from a failed query', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const values = { username: 'private', email: 'private@example.com', passwordHash: 'private-hash' };
    await addUser(database.db, values);
    const duplicate = () => addUser(database.db, values).then(() => null, (error) => error);

    const response = await request(failing(duplicate)).get('/?token=private-token');
    expect(response.status).toBe(500);
    const logged = JSON.stringify(log.mock.calls);
    expect(logged).toContain('UNIQUE constraint failed');
    for (const secret of ['private@example.com', 'private-hash', 'private-token']) {
      expect(response.text).not.toContain(secret);
      expect(logged).not.toContain(secret);
    }
  });
});
