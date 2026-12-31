// Calls the player's event routes (docs/member4-events.md, sections 5 and 7).
// Uses api.js's request for the real server, and its own sample data in `npm run dev:sample`,
// because Member 5's sample server does not know these routes.
import { request, usingSampleData } from './api.js';

async function call(gameId, path, options) {
  if (usingSampleData) {
    const { handleEventSampleRequest } = await import('../sample/game-events.js');
    return handleEventSampleRequest(options?.method ?? 'GET', String(gameId), path, options?.body);
  }
  return request(`/games/${encodeURIComponent(gameId)}/${path}`, options);
}

export const eventsApi = {
  // { month, petState, event: { title, description, category }, choices: [{ id, position, label, free, available, unavailableReason }] }
  getEvent: (gameId) => call(gameId, 'event'),
  // The result, the same as getResult.
  choose: (gameId, choiceId) => call(gameId, 'event/choose', { method: 'POST', body: { choiceId } }),
  // { month, event, choice: { label, resultText, lesson }, moneyChanges, statChanges, stats, money, petState, goalReached, yearlyReportDue }
  getResult: (gameId) => call(gameId, 'result'),
  // Member 1's route. Starts the next month and returns the game.
  nextMonth: (gameId) => call(gameId, 'next-month', { method: 'POST' }),
};
