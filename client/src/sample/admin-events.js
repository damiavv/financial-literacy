// A pretend admin server for `npm run dev:sample`, so the admin screens can be built and
// shown before Member 2's login exists. Nothing is saved: refreshing the page resets it.
// The real rules are on the server (server/src/events/validate.js); this only checks a few.
import { AdminApiError } from '../lib/adminApi.js';

const free = (label, resultText, lesson, effects = []) => ({ label, resultText, lesson, effects });

let nextId = 4;
const events = new Map(
  [
    {
      id: 1, title: 'Your tiger is sick', category: 'pet_emergency', isActive: true, used: true,
      description: "Your tiger is sneezing and won't eat. The vet says treatment costs RM80.",
      choices: [
        free('Pay the vet from savings', 'Treated early, so your tiger bounces back fast.', 'An emergency fund turns a scary surprise into a small bump.', [
          { target: 'savings', change: -8000, reason: 'Paid the vet from savings' },
          { target: 'health', change: -10, reason: 'Treated early' },
        ]),
        free('Borrow to pay the vet', 'Your tiger is treated, and you will repay the loan over 3 months.', 'Borrowing helps in a pinch, but it costs extra.', [
          { action: 'take_loan', amount_sen: 8000, reason: 'Borrowed for the vet' },
          { target: 'needs', change: -8000, reason: 'Paid the vet with the loan' },
          { target: 'health', change: -10, reason: 'Treated early' },
        ]),
        free('Wait and care at home', 'Your tiger gets sick and needs a few weeks of care to recover.', 'Saving a little each month means next time you can pay straight away.', [
          { target: 'health', change: -55, reason: 'The sickness was not treated' },
        ]),
      ],
    },
    {
      id: 2, title: 'A friend asks to borrow money', category: 'player_expense', isActive: true, used: false,
      description: 'A friend is short this month and asks to borrow RM50.',
      choices: [
        free('Lend RM50 from savings', 'Your friend is grateful.', "Only lend what you could manage without if it isn't paid back.", [
          { target: 'savings', change: -5000, reason: 'Lent RM50 to a friend from savings' },
        ]),
        free('Lend RM20 from your fun money', 'You helped in a way that fits your budget.', 'You can help without risking your own needs.', [
          { target: 'wants', change: -2000, reason: 'Lent RM20 to a friend from Wants' },
        ]),
        free('Kindly say no', 'Your friend understands.', 'Saying no to protect your budget is okay.'),
      ],
    },
    {
      id: 3, title: 'Birthday money', category: 'bonus', isActive: false, used: false,
      description: 'Your family sends RM100 for your birthday!',
      choices: [
        free("Add it all to next month's budget", 'Extra money to plan with.', 'Planning surprise money helps it go further.', [
          { target: 'unallocated', change: 10000, reason: 'Birthday money from your family' },
        ]),
        free('Treat yourself now (RM30)', 'A little treat, and the rest to plan with.', 'Enjoying part of a gift and saving the rest is a good balance.', [
          { target: 'unallocated', change: 7000, reason: 'Birthday money, after a RM30 treat' },
          { target: 'happiness', change: 10, reason: 'A birthday treat' },
        ]),
        free('Buy your tiger extra food (RM30)', 'A happy, full tiger.', 'Using extra money on needs gives your budget breathing room.', [
          { target: 'unallocated', change: 7000, reason: 'Birthday money, after RM30 of extra food' },
          { target: 'hunger', change: 15, reason: 'Extra food from your birthday money' },
        ]),
      ],
    },
  ].map((event) => [event.id, { ...event, choices: event.choices.map((choice, i) => ({ ...choice, position: i + 1 })) }]),
);

const notFound = () => new AdminApiError(404, "We couldn't find that event.");
const LAST_ACTIVE = 'At least one event must stay switched on, or the game would have no event to pick.';
const summary = ({ choices, ...event }) => event;

function check(body) {
  const problems = [];
  if (!body?.title?.trim()) problems.push({ field: 'title', message: 'The title must be 1-60 characters.' });
  if (body?.choices?.length !== 3) problems.push({ field: 'choices', message: 'An event must have exactly three choices.' });
  if (problems.length) throw new AdminApiError(400, 'This event cannot be saved.', problems);
}

function othersActive(id) {
  return [...events.values()].some((event) => event.id !== id && event.isActive);
}

export async function handleAdminSampleRequest(method, path, body) {
  const id = Number(path.slice(1));
  const event = events.get(id);
  if (path !== '' && !event && method !== 'POST') throw notFound();

  if (method === 'GET' && path === '') return { events: [...events.values()].map(summary) };
  if (method === 'GET') return structuredClone(event);
  if (method === 'POST') {
    check(body);
    const saved = { ...structuredClone(body), id: nextId++, isActive: body.isActive ?? true, used: false };
    events.set(saved.id, saved);
    return structuredClone(saved);
  }
  if (method === 'PUT') {
    check(body);
    const isActive = body.isActive ?? event.isActive;
    if (event.isActive && !isActive && !othersActive(id)) throw new AdminApiError(409, LAST_ACTIVE);
    events.set(id, { ...event, ...structuredClone(body), isActive, id, used: event.used });
    return structuredClone(events.get(id));
  }
  if (method === 'DELETE') {
    if (event.isActive && !othersActive(id)) throw new AdminApiError(409, LAST_ACTIVE);
    if (event.used) {
      events.set(id, { ...event, isActive: false });
      return { deleted: false, switchedOff: true };
    }
    events.delete(id);
    return { deleted: true };
  }
  throw notFound();
}
