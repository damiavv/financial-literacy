import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';

// Sends the screens' real fetch calls to a fresh sample event server, so eventsApi.js and api.js are tested too.
let calls;
let sample;
function useSampleServer() {
  vi.stubGlobal('fetch', async (url, { method, body }) => {
    calls.push({ method, url });
    const [, gameId, path] = /^\/api\/games\/([^/]+)\/(.+)$/.exec(url);
    try {
      const data = await sample.handleEventSampleRequest(method, gameId, path, body && JSON.parse(body));
      return new Response(JSON.stringify(data), { status: 200 });
    } catch (error) {
      return new Response(JSON.stringify({ error: error.message }), { status: error.status ?? 500 });
    }
  });
}
beforeEach(async () => {
  vi.resetModules();
  sample = await import('../sample/game-events.js');
  calls = [];
  useSampleServer();
});

const open = (path) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
const chooseButton = (name) => screen.findByRole('button', { name: new RegExp(`^${name}`) });

describe('event screen', () => {
  it('shows the event and its three choices', async () => {
    open('/games/1/event');
    expect(await screen.findByRole('heading', { name: 'Your tiger is sick' })).toBeInTheDocument();
    expect(screen.getByText('Month 3 · Life event')).toBeInTheDocument();
    expect(screen.getByText('Pet emergency')).toBeInTheDocument();
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(3);
  });

  it('greys out a choice the player cannot afford, and says why in words', async () => {
    open('/games/1/event');
    const pay = await chooseButton('Pay the vet from savings');
    expect(pay).toBeDisabled();
    expect(pay).toHaveAccessibleDescription('Not available: You need RM80 in Savings for this. You have RM50.');
  });

  it('marks the free choice and explains the loan', async () => {
    open('/games/1/event');
    expect(await chooseButton('Wait and care at home')).toHaveTextContent('Free');
    expect(await chooseButton('Borrow to pay the vet')).toHaveAccessibleDescription('RM88 to repay over 3 months');
  });

  it('sends one choice only, even after a double click', async () => {
    open('/games/1/event');
    const wait = await chooseButton('Wait and care at home');
    await userEvent.dblClick(wait);
    await screen.findByRole('heading', { name: 'What you chose' });
    expect(calls.filter((call) => call.method === 'POST')).toHaveLength(1);
  });

  it('shows the reason when the server refuses a choice, and lets the player choose again', async () => {
    open('/games/1/event');
    const borrow = await chooseButton('Borrow to pay the vet');
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ error: 'Your loans are at the limit.' }), { status: 409 }));
    await userEvent.click(borrow);
    expect(await screen.findByText('Your loans are at the limit.')).toBeInTheDocument();
    expect(await chooseButton('Borrow to pay the vet')).toBeEnabled();
  });

  it('explains when the event is already done', async () => {
    open('/games/1/event');
    await userEvent.click(await chooseButton('Wait and care at home'));
    await screen.findByRole('heading', { name: 'What you chose' });
    open('/games/1/event');
    expect(await screen.findByText("This month's event is already done.")).toBeInTheDocument();
  });
});

describe('result screen', () => {
  async function choose(name) {
    open('/games/1/event');
    await userEvent.click(await chooseButton(name));
    await screen.findByRole('heading', { name: 'What you chose' });
  }

  it('shows the choice, every change with its reason, and the lesson', async () => {
    await choose('Borrow to pay the vet');
    expect(screen.getByText('Borrow to pay the vet')).toBeInTheDocument();
    expect(screen.getByText('Your tiger is treated, and you will repay the loan over 3 months.')).toBeInTheDocument();
    const changes = within(screen.getByRole('heading', { name: 'What changed' }).closest('section'));
    expect(changes.getByText('Borrowed for the vet, with a RM8 fee')).toBeInTheDocument();
    expect(changes.getByText('Treated early')).toBeInTheDocument();
    expect(screen.getByText('Borrowing helps in a pinch, but it costs extra.')).toBeInTheDocument();
  });

  it('shows the tiger sick, in words, after waiting', async () => {
    await choose('Wait and care at home');
    expect(screen.getByRole('img', { name: 'Your tiger looks sick and has a thermometer' })).toBeInTheDocument();
    expect(screen.getByText('Sick.')).toBeInTheDocument();
    // Found by its value: StatBar's progress bar has no usable name yet (reported to Member 5).
    const values = screen.getAllByRole('progressbar').map((bar) => bar.getAttribute('aria-valuetext'));
    expect(values).toContain('35 (−55)');
  });

  it('starts the next month', async () => {
    await choose('Wait and care at home');
    await userEvent.click(screen.getByRole('button', { name: 'Next month' }));
    expect(await screen.findByRole('heading', { name: 'My tiger' })).toBeInTheDocument();
    expect(calls).toContainEqual({ method: 'POST', url: '/api/games/1/next-month' });
  });

  it('leads to the yearly report after month 12', async () => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({
      month: 12,
      event: { title: 'Birthday money', description: '', category: 'bonus' },
      choice: { label: 'Add it all', resultText: 'Extra money to plan with.', lesson: 'Plan it.' },
      moneyChanges: [{ target: 'unallocated', change: 10000, reason: 'Birthday money' }],
      statChanges: [],
      stats: { hunger: 80, cleanliness: 80, happiness: 80, health: 90 },
      money: { unallocated: 10000, needs: 0, wants: 0, savings: 50000 },
      petState: 'happy',
      goalReached: true,
      yearlyReportDue: true,
    }), { status: 200 }));
    open('/games/1/result');
    expect(await screen.findByRole('link', { name: 'See your yearly report' })).toHaveAttribute('href', '/games/1/reports/yearly');
    expect(screen.queryByRole('button', { name: 'Next month' })).not.toBeInTheDocument();
    expect(screen.getByText('Savings goal reached!')).toBeInTheDocument();
    expect(screen.getByText('RM100')).toBeInTheDocument();
  });

  it('explains when there is no result yet', async () => {
    open('/games/1/result');
    expect(await screen.findByText('There is no result to show yet. Make a choice first.')).toBeInTheDocument();
  });
});
