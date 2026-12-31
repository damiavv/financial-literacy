// A pretend server for the event and result screens in `npm run dev:sample`, so they can be
// built before the real event routes exist. Every game starts at the "Your tiger is sick"
// event with RM50 in Savings, so paying from savings is unavailable. Nothing is saved.
// The response shapes are the plan in docs/member4-events.md, sections 5 and 7.
import { ApiError } from '../lib/api.js';

const EVENT = {
  title: 'Your tiger is sick',
  description: "Your tiger is sneezing and won't eat. The vet says treatment costs RM80.",
  category: 'pet_emergency',
};

const CHOICES = [
  {
    id: 11, position: 1, label: 'Pay the vet from savings', free: false,
    available: false, unavailableReason: 'You need RM80 in Savings for this. You have RM50.',
    resultText: 'Treated early, so your tiger bounces back fast.',
    lesson: 'An emergency fund turns a scary surprise into a small bump.',
    moneyChanges: [{ target: 'savings', change: -8000, reason: 'Paid the vet from savings' }],
    statChanges: [{ target: 'health', change: -10, reason: 'Treated early' }],
  },
  {
    id: 12, position: 2, label: 'Borrow to pay the vet', free: false, available: true,
    note: 'RM88 to repay over 3 months',
    resultText: 'Your tiger is treated, and you will repay the loan over 3 months.',
    lesson: 'Borrowing helps in a pinch, but it costs extra.',
    moneyChanges: [
      { target: 'needs', change: 8000, reason: 'Borrowed for the vet' },
      { target: 'debt', change: 8800, reason: 'Borrowed for the vet, with a RM8 fee' },
      { target: 'needs', change: -8000, reason: 'Paid the vet with the loan' },
    ],
    statChanges: [{ target: 'health', change: -10, reason: 'Treated early' }],
  },
  {
    id: 13, position: 3, label: 'Wait and care at home', free: true, available: true,
    resultText: 'Your tiger gets sick and needs a few weeks of good food and baths to recover.',
    lesson: 'Saving a little each month means next time you can pay for care straight away.',
    moneyChanges: [],
    statChanges: [{ target: 'health', change: -55, reason: 'The sickness was not treated' }],
  },
];

const START = {
  month: 3,
  stats: { hunger: 70, cleanliness: 72, happiness: 75, health: 90 },
  money: { unallocated: 0, needs: 4000, wants: 3000, savings: 5000 },
};

const games = new Map();
const gameFor = (gameId) => {
  if (!games.has(gameId)) games.set(gameId, { ...structuredClone(START), step: 'event', choiceId: null });
  return games.get(gameId);
};

// The sample's own pet rule, only so the screens have something to show. Member 3's
// getPetState decides this on the real server.
const petStateOf = (stats) => (stats.health < 50 ? 'sick' : stats.hunger < 40 ? 'hungry' : stats.happiness >= 70 ? 'happy' : 'healthy');

function result(game) {
  const choice = CHOICES.find((c) => c.id === game.choiceId);
  return {
    month: game.month,
    event: EVENT,
    choice: { label: choice.label, resultText: choice.resultText, lesson: choice.lesson },
    moneyChanges: choice.moneyChanges,
    statChanges: choice.statChanges,
    stats: game.stats,
    money: game.money,
    petState: petStateOf(game.stats),
    goalReached: false,
    yearlyReportDue: game.month % 12 === 0,
  };
}

export async function handleEventSampleRequest(method, gameId, path, body) {
  const game = gameFor(gameId);
  const key = `${method} ${path}`;

  if (key === 'GET event') {
    if (game.step !== 'event') throw new ApiError(409, "This month's event is already done.");
    return {
      month: game.month,
      petState: petStateOf(game.stats),
      event: EVENT,
      choices: CHOICES.map(({ id, position, label, free, available, unavailableReason, note }) => ({
        id, position, label, free, available, unavailableReason, note,
      })),
    };
  }

  if (key === 'POST event/choose') {
    if (game.step !== 'event') throw new ApiError(409, "This month's event is already done.");
    const choice = CHOICES.find((c) => c.id === body?.choiceId);
    if (!choice) throw new ApiError(400, 'That choice is not part of this event.');
    if (!choice.available) throw new ApiError(409, choice.unavailableReason);
    for (const { target, change } of choice.moneyChanges) if (target in game.money) game.money[target] += change;
    for (const { target, change } of choice.statChanges) game.stats[target] = Math.min(100, Math.max(0, game.stats[target] + change));
    game.choiceId = choice.id;
    game.step = 'result';
    return result(game);
  }

  if (key === 'GET result') {
    if (game.step !== 'result') throw new ApiError(409, 'There is no result to show yet. Make a choice first.');
    return result(game);
  }

  if (key === 'POST next-month') {
    if (game.step !== 'result') throw new ApiError(409, 'Finish this month first.');
    games.delete(gameId); // the sample starts the same event again
    return { id: Number(gameId) || gameId, month: game.month + 1, step: 'budget' };
  }

  throw new ApiError(404, "We couldn't find that.");
}
