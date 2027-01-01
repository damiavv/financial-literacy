import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';

const FINANCE = {
  month: 4, step: 'budget', savings: 60000, unallocated: 100000, totalInvestments: 21000, totalDebt: 8800, nextRepayment: 2933, netWorth: 172200,
  goal: null, goalRange: { min: 100000, max: 300000 },
  loans: [{ id: 1, reason: 'Borrowed for the vet', borrowed: 8000, owed: 8800, nextRepayment: 2933 }],
  investments: [
    { id: 5, name: 'Growth Fund', invested: 10000, value: 11200, monthStarted: 1, monthSold: null, sold: false, sellableFrom: 4, locked: false },
    { id: 6, name: 'Steady Fund', invested: 10000, value: 9800, monthStarted: 3, monthSold: null, sold: false, sellableFrom: 6, locked: true },
  ],
  lockMonths: 3,
  funds: [{ key: 'growth', name: 'Growth Fund', risk: 'High', outcomes: [{ chance: 30, change: -1000 }, { chance: 70, change: 50 }] }],
};
const GOAL = { target: 200000, saved: 60000, percent: 30, reached: false, monthReached: null };

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
let sent;
// Answers the screen's real fetch calls. `change` answers setting a goal or selling.
function serve(finance = {}, change = () => json({}, 500)) {
  sent = [];
  vi.stubGlobal('fetch', async (url, { method, body }) => {
    if (method === 'GET') return json({ ...FINANCE, ...finance });
    sent.push({ request: `${method} ${url}`, body: body && JSON.parse(body) });
    return change();
  });
}
beforeEach(() => serve());

const open = () => render(<MemoryRouter initialEntries={['/games/7/finance']}><App /></MemoryRouter>);
const goalBox = (label = 'Your new goal (RM)') => screen.findByLabelText(label);

describe('the savings goal', () => {
  it('shows the range and a monthly guide, and sends the goal in sen', async () => {
    serve({}, () => json({ ...FINANCE, goal: GOAL }));
    open();
    const box = await goalBox();
    expect(box).toHaveAccessibleDescription('From RM1,000 to RM3,000.');
    expect(screen.getByRole('button', { name: 'Set goal' })).toBeDisabled();
    await userEvent.type(box, '2,000');
    expect(screen.getByText('RM234')).toBeInTheDocument(); // RM1,400 more, over 6 months
    expect(screen.getByText('RM117')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Set goal' }));
    expect(await screen.findByText('RM600 of RM2,000')).toBeInTheDocument();
    expect(sent).toEqual([{ request: 'PUT /api/games/7/finance/goal', body: { target: 200000 } }]);
    expect(await goalBox('Change your goal (RM)')).toHaveValue('');
  });

  it.each(['999', '3001', 'lots'])('explains why "%s" is not a goal', async (text) => {
    open();
    await userEvent.type(await goalBox(), text);
    expect(screen.getByText('! Enter an amount from RM1,000 to RM3,000.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Set goal' })).toBeDisabled();
  });

  it('shows the reason when the server refuses', async () => {
    serve({}, () => json({ error: 'Choose a goal from RM2,000 to RM4,000.' }, 400));
    open();
    await userEvent.type(await goalBox(), '1500');
    await userEvent.click(screen.getByRole('button', { name: 'Set goal' }));
    expect(await screen.findByText('Choose a goal from RM2,000 to RM4,000.')).toBeInTheDocument();
  });

  it('offers a new goal after reaching one', async () => {
    serve({ goal: { ...GOAL, reached: true, monthReached: 3 } });
    open();
    expect(await screen.findByText(/You saved RM2,000 in month 3/)).toBeInTheDocument();
    expect(await goalBox()).toBeInTheDocument();
  });
});

describe('investments', () => {
  it('shows each one with its change in words, and when it unlocks', async () => {
    open();
    const growth = within((await screen.findByText('RM112')).closest('li'));
    expect(growth.getByText('▲ +RM12')).toBeInTheDocument();
    expect(growth.getByRole('button', { name: 'Sell Growth Fund for RM112' })).toBeEnabled();
    const steady = within(screen.getByText('RM98').closest('li'));
    expect(steady.getByText('▼ \u2212RM2')).toBeInTheDocument();
    expect(steady.getByText('Locked until month 6')).toBeInTheDocument();
    expect(steady.queryByRole('button')).not.toBeInTheDocument();
  });

  it('asks before selling, then shows where the money went', async () => {
    const sold = { ...FINANCE, savings: 71200, investments: [{ ...FINANCE.investments[0], sold: true, monthSold: 4 }] };
    const reason = 'Sold Growth Fund: you put in RM100 and got back RM112';
    serve({}, () => json({ finance: sold, goalReached: true, changes: [{ target: 'investments', change: -11200, reason }, { target: 'savings', change: 11200, reason }] }));
    open();
    await userEvent.click(await screen.findByRole('button', { name: /^Sell Growth Fund/ }));
    const dialog = within(screen.getByRole('dialog', { name: 'Sell your Growth Fund?' }));
    expect(sent).toEqual([]);
    await userEvent.click(dialog.getByRole('button', { name: 'Sell' }));
    expect(await screen.findByText(reason)).toBeInTheDocument(); // once, for Savings
    expect(screen.getByText('RM712')).toBeInTheDocument();
    expect(screen.getByText('Savings goal reached!')).toBeInTheDocument();
    expect(screen.getByText('Sold investments (1)')).toBeInTheDocument();
    expect(sent).toEqual([{ request: 'POST /api/games/7/investments/5/sell', body: undefined }]);
  });

  it('explains a refusal', async () => {
    serve({}, () => json({ error: 'You have already sold this investment.' }, 409));
    open();
    await userEvent.click(await screen.findByRole('button', { name: /^Sell Growth Fund/ }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Sell' }));
    expect(await screen.findByText('You have already sold this investment.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('explains the funds and says they are made up', async () => {
    open();
    expect(await screen.findByText('High risk')).toBeInTheDocument();
    expect(screen.getByText('\u221210%')).toBeInTheDocument();
    expect(screen.getByText(/locked for 3 months/)).toBeInTheDocument();
    expect(screen.getByText(/made up for the game/)).toBeInTheDocument();
  });
});

it('shows the loans and the next repayment', async () => {
  open();
  expect(await screen.findByText('Borrowed for the vet')).toBeInTheDocument();
  expect(screen.getByText('Next repayment: RM29.33')).toBeInTheDocument();
});

it('only shows the figures outside the budget step', async () => {
  serve({ step: 'care' });
  open();
  expect(await screen.findByText(/while planning your budget, at the start of each month/)).toBeInTheDocument();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /^Sell/ })).not.toBeInTheDocument();
  expect(screen.getByText('Ready to sell when you plan your budget.')).toBeInTheDocument();
});

it('works with no goal, loans or investments', async () => {
  serve({ savings: 0, totalInvestments: 0, totalDebt: 0, nextRepayment: 0, loans: [], investments: [] });
  open();
  expect(await screen.findByText('You have no loans.')).toBeInTheDocument();
  expect(screen.getByText(/You have no investments right now/)).toBeInTheDocument();
  expect(screen.getByText(/No goal yet/)).toBeInTheDocument();
});

it('works in the sample version: keep playing, sell, then set a new goal', async () => {
  vi.resetModules();
  const server = await import('../sample/server.js');
  const call = (method, path, body) => server.handleSampleRequest(method, `/games/1${path}`, body);
  await call('POST', '/next-month');
  const before = await call('GET', '/finance');
  const { finance } = await call('POST', '/investments/1/sell');
  expect(finance.savings).toBe(before.savings + before.investments[0].value);
  await expect(call('POST', '/investments/2/sell')).rejects.toThrow(/locked/);
  const { goal } = await call('PUT', '/finance/goal', { target: finance.goalRange.max });
  expect(goal).toMatchObject({ target: finance.goalRange.max, reached: false });
});
