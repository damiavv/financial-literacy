import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';
import { parseMoney } from '../lib/parseMoney.js';

// Answers by "METHOD /path": [status, body]. Every request is kept in `sent`.
let answers, sent;
beforeEach(() => {
  answers = { 'GET /games': [200, { games: [] }] };
  sent = [];
  vi.stubGlobal('fetch', async (url, { method, body }) => {
    const key = `${method} ${url.replace('/api', '')}`;
    sent.push({ key, body: body && JSON.parse(body) });
    const [status, data] = answers[key] ?? [404, { error: `No answer for ${key}` }];
    return new Response(status === 204 ? null : JSON.stringify(data), { status });
  });
});
const open = (path) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
const type = (label, text) => userEvent.type(screen.getByLabelText(label), text);
const click = (name) => userEvent.click(screen.getByRole('button', { name }));
const bodyOf = (key) => sent.find((request) => request.key === key)?.body;

describe('parseMoney', () => {
  it.each([['250', 25000], ['12.5', 1250], ['0.07', 7], ['RM1,000', 100000], ['', 0], ['-5', null], ['1.234', null], ['abc', null]])('reads %s', (text, sen) => {
    expect(parseMoney(text)).toBe(sen);
  });
});

describe('budget', () => {
  beforeEach(() => {
    answers['GET /games/1/budget'] = [200, {
      month: 2, unallocated: 90000, minInvestment: 1000,
      sources: [{ change: 100000, reason: 'Your monthly salary arrived' }, { change: -10000, reason: 'Loan repayment' }],
      money: { needs: 5000, wants: 0, savings: 20000 },
      funds: [{ key: 'steady', name: 'Steady Fund', risk: 'Low' }],
    }];
    answers['POST /games/1/budget'] = [200, { step: 'care', week: 1, goalReached: true, changes: [{ target: 'needs', change: 50000, reason: 'Set aside for Needs' }] }];
  });

  it('can only be confirmed when everything is planned and a fund is chosen', async () => {
    open('/games/1/budget');
    await screen.findByText('Loan repayment');
    const confirm = screen.getByRole('button', { name: 'Confirm budget' });
    await type('Needs (RM)', '500');
    expect(screen.getByRole('status')).toHaveTextContent('RM400 left');
    await type('Savings (RM)', '300.50');
    await type('Investments (RM)', '99.50');
    expect(screen.getByRole('status')).toHaveTextContent('All planned');
    expect(confirm).toBeDisabled();
    await userEvent.click(screen.getByRole('radio', { name: /Steady Fund/ }));
    await userEvent.click(confirm);
    expect(await screen.findByRole('heading', { name: 'Your budget is set' })).toBeInTheDocument();
    expect(screen.getByText('Set aside for Needs')).toBeInTheDocument();
    expect(screen.getByText('Savings goal reached!')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open shop' })).toHaveAttribute('href', '/games/1/shop');
    expect(bodyOf('POST /games/1/budget')).toEqual({ needs: 50000, wants: 0, savings: 30050, investment: { option: 'steady', amount: 9950 } });
  });

  it('hides investing until there are funds', async () => {
    answers['GET /games/1/budget'][1].funds = [];
    open('/games/1/budget');
    await screen.findByText('Loan repayment');
    expect(screen.queryByText('Invest (optional)')).not.toBeInTheDocument();
  });

  it('says when the split is too much', async () => {
    open('/games/1/budget');
    await screen.findByText('Loan repayment');
    await type('Needs (RM)', '950');
    expect(screen.getByRole('status')).toHaveTextContent('RM50 too much');
    expect(screen.getByRole('button', { name: 'Confirm budget' })).toBeDisabled();
  });
});

describe('shop', () => {
  const shop = (needs, hunger) => ({
    open: true, month: 1, week: 2, money: { needs, wants: 0 }, petState: hunger < 40 ? 'hungry' : 'healthy', problems: hunger < 40 ? ['hungry'] : [],
    stats: { hunger, cleanliness: 70, happiness: 60, health: 90 },
    items: [
      { key: 'food', name: 'Food', description: 'A meal.', price: 7000, paidFrom: 'needs', stat: 'hunger', change: 10, unavailable: null },
      { key: 'toy', name: 'Toy', description: 'A toy.', price: 3000, paidFrom: 'wants', stat: 'happiness', change: 7, unavailable: 'Toy costs RM30, but you have RM0 in Wants.' },
    ],
  });

  it('buys an item, then shows the new values and the reason', async () => {
    answers['GET /games/1/shop'] = [200, shop(10000, 35)];
    answers['POST /games/1/shop/buy'] = [200, {
      changes: [{ target: 'needs', change: -7000, reason: 'Bought: Food' }, { target: 'hunger', change: 10, reason: 'A good meal' }],
      shop: shop(3000, 45),
    }];
    open('/games/1/shop');
    expect(await screen.findByRole('button', { name: 'Buy Toy' })).toBeDisabled();
    expect(screen.getByText(/you have RM0 in Wants/)).toBeInTheDocument();
    expect(screen.getByText('35 · Low')).toBeInTheDocument();
    await click('Buy Food');
    expect(await screen.findByText('A good meal')).toBeInTheDocument();
    expect(screen.getByText('45 (+10)')).toBeInTheDocument();
    expect(bodyOf('POST /games/1/shop/buy')).toEqual({ itemKey: 'food', week: 2 });
  });
});

describe('income and spending', () => {
  it('lists the money changes for the month', async () => {
    answers['GET /games/1/transactions'] = [200, {
      month: 1, months: [1], income: 100000, spending: 7000,
      transactions: [{ id: 1, week: 3, type: 'purchase', target: 'needs', change: -7000, reason: 'Bought: Food' }],
    }];
    open('/games/1/transactions');
    const table = await screen.findByRole('table');
    expect(within(table).getByRole('row', { name: 'Bought: Food Needs 3 −RM70' })).toBeInTheDocument();
  });
});
