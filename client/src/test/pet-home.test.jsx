import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';

const GAME = {
  id: 7, month: 4, step: 'care', week: 2, yearlyReportDue: false,
  stats: { hunger: 70, cleanliness: 72, happiness: 73, health: 94 }, petState: 'happy', problems: [],
  money: { unallocated: 0, needs: 40000, wants: 15000, savings: 60000 },
};
const FINANCE = {
  savings: 60000, unallocated: 0, totalInvestments: 0, totalDebt: 0, nextRepayment: 0, netWorth: 60000,
  goal: { target: 200000, saved: 60000, percent: 30, reached: false, monthReached: null },
};

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
let calls;
// Answers the screen's real fetch calls. `endWeek` is a function, so a test can decide when it answers.
function serve({ game = {}, finance = {}, endWeek = () => json({ game: GAME, statChanges: [] }) } = {}) {
  calls = [];
  vi.stubGlobal('fetch', async (url, { method, body }) => {
    if (method === 'POST') {
      calls.push({ url, body: JSON.parse(body) });
      return endWeek();
    }
    if (url.endsWith('/finance')) return finance instanceof Response ? finance : json({ ...FINANCE, ...finance });
    return game instanceof Response ? game : json({ ...GAME, ...game });
  });
}
beforeEach(() => serve());

const open = (entry = '/games/7') => render(<MemoryRouter initialEntries={[entry]}><App /></MemoryRouter>);
const link = (name) => screen.findByRole('link', { name });
const nextWeek = () => screen.findByRole('button', { name: 'Next week' });

describe('the next step', () => {
  it.each([
    ['budget', 'Plan your budget', '/games/7/budget'],
    ['event', 'See what happens this month', '/games/7/event'],
    ['result', "See this month's results", '/games/7/result'],
    ['finished', 'See your final report', '/games/7/game-over'],
  ])('in the %s step is "%s"', async (step, name, href) => {
    serve({ game: { step, week: null } });
    open();
    expect(await link(name)).toHaveAttribute('href', href);
    expect(screen.queryByRole('button', { name: /week|care/i })).not.toBeInTheDocument();
  });

  it('in Care is the shop or the next week', async () => {
    open();
    expect(await link('Open shop')).toHaveAttribute('href', '/games/7/shop');
    expect(await nextWeek()).toBeEnabled();
    expect(screen.getByText('Month 4 · Care, week 2 of 4')).toBeInTheDocument();
  });

  it('after every 12th month is the yearly report', async () => {
    serve({ game: { step: 'result', week: null, month: 12, yearlyReportDue: true } });
    open();
    expect(await link('See your yearly report')).toHaveAttribute('href', '/games/7/reports/yearly');
  });
});

describe('the tiger', () => {
  it.each([
    ['happy', [], /looks happy/, ['Happy.']],
    ['healthy', [], /looks healthy/, ['Healthy.']],
    ['dirty', ['dirty'], /looks dirty/, ['Dirty.']],
    ['hungry', ['hungry', 'dirty'], /looks hungry/, ['Hungry.', 'Dirty.']],
    ['sick', ['sick', 'hungry', 'dirty'], /looks sick/, ['Sick.', 'Hungry.', 'Dirty.']],
  ])('looks %s, and lists the problems %j in words', async (petState, problems, alt, words) => {
    serve({ game: { petState, problems } });
    open();
    expect(await screen.findByRole('button', { name: alt })).toBeInTheDocument();
    const list = within(screen.getByRole('list', { name: 'How your tiger is' }));
    expect(list.getAllByRole('listitem').map((item) => item.querySelector('strong').textContent)).toEqual(words);
    const low = screen.getAllByRole('progressbar').filter((bar) => bar.getAttribute('aria-valuetext').endsWith('Low'));
    expect(low).toHaveLength(problems.length);
  });

  it('reacts when the player pets it', async () => {
    open();
    await userEvent.click(await screen.findByRole('button', { name: /Pet your tiger/ }));
    expect(screen.getByText('Your tiger loves that!')).toBeInTheDocument();
  });
});

describe('the money', () => {
  it('shows the balances, goal and loan', async () => {
    serve({ finance: { totalDebt: 8800, nextRepayment: 2933 } });
    open();
    expect(await screen.findByText('RM400')).toBeInTheDocument();
    expect(screen.getByText('RM600 of RM2,000')).toBeInTheDocument();
    expect(screen.getByText('RM88')).toBeInTheDocument();
    expect(screen.getByText('RM29.33')).toBeInTheDocument();
  });

  it('works with no money, goal or loan', async () => {
    serve({ game: { money: { unallocated: 0, needs: 0, wants: 0, savings: 0 } }, finance: { goal: null } });
    open();
    expect(await screen.findByText(/No savings goal yet/)).toBeInTheDocument();
    expect(screen.getAllByText('RM0')).toHaveLength(3);
    expect(screen.queryByText(/You owe/)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Set a goal' })).not.toBeInTheDocument(); // only while budgeting
  });

  it('offers a goal while budgeting, and a new one after reaching it', async () => {
    serve({ game: { step: 'budget', week: null, money: { ...GAME.money, unallocated: 100000 } }, finance: { goal: null } });
    const { unmount } = open();
    expect(await link('Set a goal')).toHaveAttribute('href', '/games/7/finance');
    expect(screen.getByText('RM1,000')).toBeInTheDocument();
    unmount();
    serve({ game: { step: 'budget', week: null }, finance: { goal: { ...FINANCE.goal, reached: true, monthReached: 3 } } });
    open();
    expect(await link('Set a new goal')).toBeInTheDocument();
  });

  it('still works when only the goal and loans fail to load', async () => {
    serve({ finance: json({}, 500) });
    open();
    expect(await screen.findByText(/couldn't load your goal and loans/)).toBeInTheDocument();
    expect(await nextWeek()).toBeEnabled();
  });
});

describe('ending a week', () => {
  const AFTER = {
    game: { ...GAME, week: 3, stats: { ...GAME.stats, hunger: 60 } },
    statChanges: [{ target: 'hunger', change: -10, reason: 'A week went by and your tiger got hungrier' }],
  };

  it('moves the bars, shows each reason, and takes the player to it', async () => {
    serve({ endWeek: () => json(AFTER) });
    open();
    await userEvent.click(await nextWeek());
    expect(await screen.findByText('A week went by and your tiger got hungrier')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Week 2 is over' })).toHaveFocus();
    expect(screen.getByText('Month 4 · Care, week 3 of 4')).toBeInTheDocument();
    expect(screen.getByText('60 (\u221210)')).toBeInTheDocument();
    expect(calls).toEqual([{ url: '/api/games/7/care/end-week', body: { week: 2 } }]);
  });

  it('sends one request after a double click', async () => {
    let answer;
    serve({ endWeek: () => new Promise((resolve) => { answer = () => resolve(json(AFTER)); }) });
    open();
    await userEvent.dblClick(await nextWeek());
    expect(screen.getByRole('button', { name: 'One moment…' })).toBeDisabled();
    answer();
    await screen.findByRole('heading', { name: 'Week 2 is over' });
    expect(calls).toHaveLength(1);
  });

  it('explains a refusal, and can refresh', async () => {
    serve({ endWeek: () => json({ error: 'It is week 3 now. Nothing was changed.' }, 409) });
    open();
    await userEvent.click(await nextWeek());
    expect(await screen.findByText('It is week 3 now. Nothing was changed.')).toBeInTheDocument();
    serve({ game: { week: 3 } });
    await userEvent.click(screen.getByRole('button', { name: 'Refresh this page' }));
    expect(await screen.findByText('Month 4 · Care, week 3 of 4')).toBeInTheDocument();
  });
});

describe('finishing Care', () => {
  const finish = () => screen.findByRole('button', { name: 'Finish care' });
  const EVENT = { game: { ...GAME, step: 'event', week: null }, statChanges: [] };

  it('asks first when the tiger is hungry or dirty', async () => {
    serve({ game: { week: 4, petState: 'hungry', problems: ['hungry', 'dirty'] }, endWeek: () => json(EVENT) });
    open();
    await userEvent.click(await finish());
    const dialog = within(screen.getByRole('dialog', { name: 'Your tiger is still hungry and dirty' }));
    await userEvent.click(dialog.getByRole('button', { name: 'Go back' }));
    expect(calls).toEqual([]);

    await userEvent.click(await finish());
    await userEvent.click(dialog.getByRole('button', { name: 'Finish care anyway' }));
    expect(await link('See what happens this month')).toBeInTheDocument();
    expect(calls).toHaveLength(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('does not ask when the tiger is fed and clean', async () => {
    serve({ game: { week: 4 }, endWeek: () => json(EVENT) });
    open();
    await userEvent.click(await finish());
    expect(await link('See what happens this month')).toBeInTheDocument();
  });
});

it('shows what changed when the shop sends the player back, once', async () => {
  const changes = [{ target: 'hunger', change: 10, reason: 'You bought food' }, { target: 'needs', change: -7000, reason: 'You bought food' }];
  open({ pathname: '/games/7', state: { changes, reaction: 'eat' } });
  expect(await screen.findByRole('heading', { name: 'What changed' })).toBeInTheDocument();
  expect(screen.getByText('70 (+10)')).toBeInTheDocument();
  expect(document.querySelector('.t-react-eat')).toBeInTheDocument();
});

describe('when something goes wrong', () => {
  it.each([
    [404, 'Main menu', "We couldn't find this game."],
    [401, 'Log in', 'Please log in again to carry on. Your progress is saved.'],
  ])('a %i offers "%s"', async (status, name, text) => {
    serve({ game: json({}, status) });
    open();
    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(await link(name)).toBeInTheDocument();
  });

  it('can try again after a server problem', async () => {
    serve({ game: json({ error: 'SQLITE_ERROR' }, 500) });
    open();
    const again = await screen.findByRole('button', { name: 'Try again' });
    expect(screen.queryByText(/SQLITE/)).not.toBeInTheDocument();
    serve();
    await userEvent.click(again);
    await waitFor(async () => expect(await nextWeek()).toBeEnabled());
  });
});
