import express from 'express';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EVENTS } from '../src/data/events.js';
import { addEvents, listEvents } from '../src/events/admin.js';
import { AppError, errorHandler } from '../src/middleware/errors.js';
import { adminEventRoutes } from '../src/routes/admin-events.js';
import { createTestDatabase } from './helpers.js';

let database;
let db;
let app;

// Stands in for Member 2's login check: the test-role header says who is asking.
function requireUser(req, res, next) {
  const role = req.get('test-role');
  if (!role) throw new AppError(401, 'Please log in.');
  req.user = { id: 1, role };
  next();
}

beforeEach(async () => {
  database = await createTestDatabase();
  db = database.db;
  await addEvents(db, EVENTS.slice(0, 3));
  app = express();
  app.use(express.json());
  app.use('/api/admin/events', adminEventRoutes({ db, requireUser }));
  app.use(errorHandler);
});
afterEach(() => database.close());

const as = (role) => {
  const go = (method, path = '') => {
    const req = request(app)[method](`/api/admin/events${path}`);
    return role ? req.set('test-role', role) : req;
  };
  return {
    get: (path) => go('get', path),
    post: (body) => go('post').send(body),
    put: (path, body) => go('put', path).send(body),
    delete: (path) => go('delete', path),
  };
};
const admin = as('admin');
const firstId = async () => (await listEvents(db))[0].id;

describe('who can use the admin routes', () => {
  it('refuses someone who is not logged in', async () => {
    const response = await as(null).get();
    expect(response.status).toBe(401);
  });

  it('refuses a player on every route', async () => {
    const player = as('player');
    const id = await firstId();
    const responses = await Promise.all([
      player.get(),
      player.get(`/${id}`),
      player.post(EVENTS[0]),
      player.put(`/${id}`, EVENTS[0]),
      player.delete(`/${id}`),
    ]);
    for (const response of responses) {
      expect(response.status).toBe(403);
      expect(response.body).toEqual({ error: 'Only admins can manage life events.' });
    }
    expect(await listEvents(db)).toHaveLength(3);
  });
});

describe('GET /api/admin/events', () => {
  it('lists every event', async () => {
    const response = await admin.get();
    expect(response.status).toBe(200);
    expect(response.body.events).toHaveLength(3);
    expect(response.body.events[0]).toMatchObject({ title: EVENTS[0].title, isActive: true, used: false });
  });
});

describe('GET /api/admin/events/:eventId', () => {
  it('returns one event with its choices', async () => {
    const response = await admin.get(`/${await firstId()}`);
    expect(response.status).toBe(200);
    expect(response.body.choices).toHaveLength(3);
    expect(response.body.choices[1].effects).toEqual(EVENTS[0].choices[1].effects);
  });

  it('gives "not found" for a missing or badly written id', async () => {
    for (const id of ['999', 'abc', '-1', '1.5']) {
      const response = await admin.get(`/${id}`);
      expect(response.status).toBe(404);
      expect(response.body).toEqual({ error: "We couldn't find that event." });
    }
  });
});

describe('POST /api/admin/events', () => {
  it('creates an event', async () => {
    const response = await admin.post(EVENTS[3]);
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ title: EVENTS[3].title, isActive: true });
    expect(await listEvents(db)).toHaveLength(4);
  });

  it('lists every problem with its field', async () => {
    const event = structuredClone(EVENTS[3]);
    event.title = '';
    event.choices[2].effects = [{ target: 'wants', change: -1000, reason: 'A cost' }];
    const response = await admin.post(event);
    expect(response.status).toBe(400);
    expect(response.body.problems).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'title' }),
        { field: 'choices', message: 'At least one choice must be free: no money taken and no loan.' },
      ]),
    );
    expect(await listEvents(db)).toHaveLength(3);
  });

  it('refuses an empty request', async () => {
    const response = await admin.post(undefined);
    expect(response.status).toBe(400);
    expect(response.body.problems.length).toBeGreaterThan(0);
  });

  it('refuses a request that is not valid JSON', async () => {
    const response = await request(app)
      .post('/api/admin/events')
      .set('test-role', 'admin')
      .set('content-type', 'application/json')
      .send('{"title": ');
    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: 'That request was not valid JSON.' });
  });

  it('keeps text that looks like HTML exactly as typed', async () => {
    const response = await admin.post({ ...EVENTS[3], title: '<img src=x onerror=alert(1)>' });
    expect(response.status).toBe(201);
    expect(response.body.title).toBe('<img src=x onerror=alert(1)>');
  });
});

describe('PUT /api/admin/events/:eventId', () => {
  it('updates an event', async () => {
    const id = await firstId();
    const response = await admin.put(`/${id}`, { ...EVENTS[0], title: 'Your tiger has a cold' });
    expect(response.status).toBe(200);
    expect(response.body.title).toBe('Your tiger has a cold');
  });

  it('switches an event off', async () => {
    const response = await admin.put(`/${await firstId()}`, { ...EVENTS[0], isActive: false });
    expect(response.body.isActive).toBe(false);
  });

  it('lists the problems of an invalid change', async () => {
    const event = structuredClone(EVENTS[0]);
    event.choices.pop();
    const response = await admin.put(`/${await firstId()}`, event);
    expect(response.status).toBe(400);
    expect(response.body.problems).toEqual([{ field: 'choices', message: 'An event must have exactly three choices.' }]);
  });

  it('gives "not found" for a missing event', async () => {
    expect((await admin.put('/999', EVENTS[0])).status).toBe(404);
  });
});

describe('DELETE /api/admin/events/:eventId', () => {
  it('deletes an unused event', async () => {
    const response = await admin.delete(`/${await firstId()}`);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ deleted: true });
    expect(await listEvents(db)).toHaveLength(2);
  });

  it('refuses to delete the last active event', async () => {
    const [first, second, third] = await listEvents(db);
    await admin.delete(`/${first.id}`);
    await admin.delete(`/${second.id}`);
    const response = await admin.delete(`/${third.id}`);
    expect(response.status).toBe(409);
    expect(response.body.error).toMatch(/At least one event must stay switched on/);
  });

  it('gives "not found" for a missing event', async () => {
    expect((await admin.delete('/999')).status).toBe(404);
  });
});
