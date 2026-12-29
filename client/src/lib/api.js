export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const FRIENDLY = {
  401: 'Please log in again to carry on. Your progress is saved.',
  403: "We couldn't find this game.",
  404: "We couldn't find this game.",
};
const FALLBACK = "Something went wrong on our side. Your progress is saved, so it's safe to try again.";

// Sample data is used only by `npm run dev:sample`, and is left out of the real build.
export const usingSampleData = import.meta.env.MODE === 'sample';

export async function request(path, { method = 'GET', body } = {}) {
  if (import.meta.env.MODE === 'sample') {
    const { handleSampleRequest } = await import('../sample/server.js');
    return handleSampleRequest(method, path, body);
  }

  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "We can't reach the game. Check your connection, then try again.");
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    // Only 4xx messages are written for players; never show server internals.
    const fromServer = response.status < 500 && typeof data?.error === 'string' ? data.error : null;
    throw new ApiError(response.status, FRIENDLY[response.status] ?? fromServer ?? FALLBACK);
  }
  if (data === null && response.status !== 204) throw new ApiError(response.status, FALLBACK);
  return data;
}

const game = (id) => `/games/${encodeURIComponent(id)}`;

// Routes are described in docs/member5-ui.md.
export const api = {
  listGames: () => request('/games'),
  createGame: () => request('/games', { method: 'POST' }),
  getGame: (id) => request(game(id)),
  getFinance: (id) => request(`${game(id)}/finance`),
  getHistory: (id) => request(`${game(id)}/finance/history`),
  getReport: (id, type) => request(`${game(id)}/reports/${type}`),
  keepPlaying: (id) => request(`${game(id)}/next-month`, { method: 'POST' }),
  finishGame: (id) => request(`${game(id)}/finish`, { method: 'POST' }),
};
