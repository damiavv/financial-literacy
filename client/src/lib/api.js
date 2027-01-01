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
    // Login errors are about the details typed in, so the server's own message is the right one.
    const friendly = path.startsWith('/auth/') ? null : FRIENDLY[response.status];
    throw new ApiError(response.status, friendly ?? fromServer ?? FALLBACK);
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
  // Member 3: returns { game, statChanges }. `week` is the week being ended.
  endWeek: (id, week) => request(`${game(id)}/care/end-week`, { method: 'POST', body: { week } }),
  getFinance: (id) => request(`${game(id)}/finance`),
  // `target` is in sen. Returns the finance details again.
  setGoal: (id, target) => request(`${game(id)}/finance/goal`, { method: 'PUT', body: { target } }),
  // Returns { finance, changes, goalReached }.
  sellInvestment: (id, investmentId) => request(`${game(id)}/investments/${encodeURIComponent(investmentId)}/sell`, { method: 'POST' }),
  getHistory: (id) => request(`${game(id)}/finance/history`),
  getReport: (id, type) => request(`${game(id)}/reports/${type}`),
  keepPlaying: (id) => request(`${game(id)}/next-month`, { method: 'POST' }),
  finishGame: (id) => request(`${game(id)}/finish`, { method: 'POST' }),

  // Member 2: accounts, budget and shop. Routes are described in docs/member2-plan.md.
  register: (details) => request('/auth/register', { method: 'POST', body: details }),
  login: (details) => request('/auth/login', { method: 'POST', body: details }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  forgotPassword: (email) => request('/auth/forgot-password', { method: 'POST', body: { email } }),
  resetPassword: (details) => request('/auth/reset-password', { method: 'POST', body: details }),
  getAccount: () => request('/account'),
  updateAccount: (changes) => request('/account', { method: 'PUT', body: changes }),
  deleteAccount: (currentPassword) => request('/account', { method: 'DELETE', body: { currentPassword } }),
  getBudget: (id) => request(`${game(id)}/budget`),
  confirmBudget: (id, split) => request(`${game(id)}/budget`, { method: 'POST', body: split }),
  getShop: (id) => request(`${game(id)}/shop`),
  buyItem: (id, itemKey, week) => request(`${game(id)}/shop/buy`, { method: 'POST', body: { itemKey, week } }),
  getTransactions: (id, month) => request(`${game(id)}/transactions${month ? `?month=${month}` : ''}`),
};
