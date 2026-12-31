// Calls the admin event routes (docs/member4-events.md, section 5).
// It has its own request function, because api.js turns 403 and 404 into "We couldn't find
// this game", and drops the `problems` list the admin form needs.
import { usingSampleData } from './api.js';

export class AdminApiError extends Error {
  constructor(status, message, problems = []) {
    super(message);
    this.name = 'AdminApiError';
    this.status = status;
    this.problems = problems;
  }
}

const FALLBACK = "Something went wrong on our side. Nothing was changed, so it's safe to try again.";

async function adminRequest(path, { method = 'GET', body } = {}) {
  if (usingSampleData) {
    const { handleAdminSampleRequest } = await import('../sample/admin-events.js');
    return handleAdminSampleRequest(method, path, body);
  }

  let response;
  try {
    response = await fetch(`/api/admin/events${path}`, {
      method,
      credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new AdminApiError(0, "We can't reach the game. Check your connection, then try again.");
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    // 4xx messages are written for people; never show server internals from a 5xx.
    const message = response.status < 500 && typeof data?.error === 'string' ? data.error : FALLBACK;
    const problems = Array.isArray(data?.problems) ? data.problems : [];
    throw new AdminApiError(response.status, message, problems);
  }
  return data;
}

const one = (id) => `/${encodeURIComponent(id)}`;

export const adminApi = {
  listEvents: () => adminRequest(''),
  getEvent: (id) => adminRequest(one(id)),
  createEvent: (event) => adminRequest('', { method: 'POST', body: event }),
  updateEvent: (id, event) => adminRequest(one(id), { method: 'PUT', body: event }),
  deleteEvent: (id) => adminRequest(one(id), { method: 'DELETE' }),
  // The server saves a whole event at once, so load it, then send it back switched on or off.
  async setActive(id, isActive) {
    const event = await adminRequest(one(id));
    return adminRequest(one(id), { method: 'PUT', body: { ...toSaved(event), isActive } });
  },
};

// Only the fields the server saves.
export function toSaved(event) {
  return {
    title: event.title,
    description: event.description,
    category: event.category,
    isActive: event.isActive,
    choices: event.choices.map(({ position, label, effects, resultText, lesson }) => ({
      position, label, effects, resultText, lesson,
    })),
  };
}
