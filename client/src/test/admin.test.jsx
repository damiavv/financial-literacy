import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';
import { fromForm } from '../screens/AdminEventForm.jsx';

// Sends the page's real fetch calls to a fresh sample admin server, so adminApi.js is tested too.
let calls;
beforeEach(async () => {
  vi.resetModules();
  const sample = await import('../sample/admin-events.js');
  calls = [];
  vi.stubGlobal('fetch', async (url, { method, body }) => {
    calls.push({ method, url });
    try {
      const data = await sample.handleAdminSampleRequest(method, url.replace('/api/admin/events', ''), body && JSON.parse(body));
      return new Response(JSON.stringify(data), { status: 200 });
    } catch (error) {
      return new Response(JSON.stringify({ error: error.message, problems: error.problems }), { status: error.status ?? 500 });
    }
  });
});

const open = (path) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
const failWith = (status, body = {}) => vi.stubGlobal('fetch', async () => new Response(JSON.stringify(body), { status }));
const article = async (title) => (await screen.findByRole('heading', { name: title })).closest('article');

describe('admin event list', () => {
  it('lists every event with its kind and whether it is switched on or used', async () => {
    open('/admin/events');
    expect(await screen.findByRole('heading', { name: 'Life events' })).toBeInTheDocument();
    expect(screen.getByText('3 events, 2 switched on. Only switched-on events can be picked in a game.')).toBeInTheDocument();

    const sick = within(await article('Your tiger is sick'));
    expect(sick.getByText('Pet emergency')).toBeInTheDocument();
    expect(sick.getByText('Used in a game')).toBeInTheDocument();
    expect(within(await article('Birthday money')).getByText('– Switched off')).toBeInTheDocument();
  });

  it('tells a player that only admins can manage events', async () => {
    failWith(403, { error: 'Only admins can manage life events.' });
    open('/admin/events');
    expect(await screen.findByText('Only admins can manage life events.')).toBeInTheDocument();
  });

  it('offers login when logged out', async () => {
    failWith(401, { error: 'Please log in.' });
    open('/admin/events');
    expect(await screen.findByRole('link', { name: 'Log in' })).toBeInTheDocument();
  });

  it('switches an event on', async () => {
    open('/admin/events');
    await userEvent.click(await screen.findByRole('button', { name: 'Switch on "Birthday money"' }));
    expect(await screen.findByText('"Birthday money" is now switched on.')).toBeInTheDocument();
    expect(await screen.findByText(/3 switched on/)).toBeInTheDocument();
  });

  it('explains why the last active event cannot be switched off', async () => {
    open('/admin/events');
    await userEvent.click(await screen.findByRole('button', { name: 'Switch off "Your tiger is sick"' }));
    await screen.findByText('"Your tiger is sick" is now switched off.');
    await userEvent.click(await screen.findByRole('button', { name: 'Switch off "A friend asks to borrow money"' }));
    expect(await screen.findByText(/At least one event must stay switched on/)).toBeInTheDocument();
  });

  it('deletes an unused event after asking', async () => {
    open('/admin/events');
    await userEvent.click(await screen.findByRole('button', { name: 'Delete "A friend asks to borrow money"' }));
    expect(screen.getByRole('heading', { name: 'Delete this event?' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('"A friend asks to borrow money" was deleted.')).toBeInTheDocument();
    expect(await screen.findByText(/^2 events/)).toBeInTheDocument();
  });

  it('switches off a used event instead of deleting it', async () => {
    open('/admin/events');
    await userEvent.click(await screen.findByRole('button', { name: 'Delete "Your tiger is sick"' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText(/has been used in a game, so it was switched off instead/)).toBeInTheDocument();
  });

  it('keeps the event when the admin goes back', async () => {
    open('/admin/events');
    await userEvent.click(await screen.findByRole('button', { name: 'Delete "A friend asks to borrow money"' }));
    await userEvent.click(screen.getByRole('button', { name: 'Go back' }));
    expect(calls.some((call) => call.method === 'DELETE')).toBe(false);
  });
});

describe('admin event form', () => {
  async function fillNewEvent(title) {
    open('/admin/events/new');
    await userEvent.type(await screen.findByLabelText('Title'), title);
    await userEvent.type(screen.getByLabelText('Description'), 'A test event.');
    for (const [i, input] of screen.getAllByLabelText('Button label').entries()) await userEvent.type(input, `Choice ${i + 1}`);
    for (const input of screen.getAllByLabelText('Result text (what happened)')) await userEvent.type(input, 'Something happened.');
    for (const input of screen.getAllByLabelText('Lesson (1-2 supportive sentences)')) await userEvent.type(input, 'A kind lesson.');
  }

  it('adds an event with a money effect', async () => {
    await fillNewEvent('Rainy day');
    await userEvent.click(screen.getAllByRole('button', { name: 'Add an effect' })[0]);
    await userEvent.type(screen.getByLabelText('Amount (RM)'), '-80');
    await userEvent.type(screen.getByLabelText('Reason the player sees'), 'Bought an umbrella');
    await userEvent.click(screen.getByRole('button', { name: 'Save event' }));

    expect(await screen.findByText('"Rainy day" was saved.')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Rainy day' })).toBeInTheDocument();
  });

  it('checks amounts before sending anything', async () => {
    await fillNewEvent('Rainy day');
    await userEvent.click(screen.getAllByRole('button', { name: 'Add an effect' })[0]);
    await userEvent.type(screen.getByLabelText('Amount (RM)'), 'lots');
    await userEvent.click(screen.getByRole('button', { name: 'Save event' }));

    expect(await screen.findByText('Effect 1: enter a number.')).toBeInTheDocument();
    expect(screen.getByText('Choice 1, effects:')).toBeInTheDocument();
    expect(calls.some((call) => call.method === 'POST')).toBe(false);
  });

  it("shows every problem the server finds, and marks the field", async () => {
    await fillNewEvent(' ');
    await userEvent.click(screen.getByRole('button', { name: 'Save event' }));
    expect(await screen.findByText('The title must be 1-60 characters.')).toBeInTheDocument();
    expect(screen.getByLabelText('Title')).toHaveAttribute('aria-invalid', 'true');
  });

  it('edits an event, showing a loan in RM', async () => {
    open('/admin/events/1');
    const title = await screen.findByLabelText('Title');
    expect(title).toHaveValue('Your tiger is sick');
    const loanAmount = screen.getAllByLabelText('Amount (RM)').find((input) => input.value === '80' && input.closest('fieldset').textContent.includes('Debt and Needs'));
    expect(loanAmount).toBeDefined();

    await userEvent.clear(title);
    await userEvent.type(title, 'Your tiger has a cold');
    await userEvent.click(screen.getByRole('button', { name: 'Save event' }));
    expect(await screen.findByRole('heading', { name: 'Your tiger has a cold' })).toBeInTheDocument();
  });

  it('shows admin text that looks like HTML as plain text', async () => {
    open('/admin/events/2');
    const title = await screen.findByLabelText('Title');
    await userEvent.clear(title);
    await userEvent.type(title, '<b>Bold</b>');
    await userEvent.click(screen.getByRole('button', { name: 'Save event' }));
    expect(await screen.findByRole('heading', { name: '<b>Bold</b>' })).toBeInTheDocument();
    expect(document.querySelector('b')).toBeNull();
  });

  it('says when an event does not exist', async () => {
    open('/admin/events/999');
    expect(await screen.findByText("We couldn't find that event.")).toBeInTheDocument();
  });
});

describe('fromForm', () => {
  const form = (rows) => ({
    title: 't', description: 'd', category: 'bonus', isActive: true,
    choices: [{ position: 1, label: 'l', resultText: 'r', lesson: 'x', rows }],
  });

  it('turns RM into sen, and a loan into take_loan', () => {
    const { event } = fromForm(form([
      { kind: 'loan', target: '', amount: '80', reason: 'Borrowed' },
      { kind: 'money', target: 'needs', amount: '-80', reason: 'Paid' },
      { kind: 'money', target: 'unallocated', amount: '12.50', reason: 'Bonus' },
      { kind: 'stat', target: 'health', amount: '-10', reason: 'Hurt' },
    ]));
    expect(event.choices[0].effects).toEqual([
      { action: 'take_loan', amount_sen: 8000, reason: 'Borrowed' },
      { target: 'needs', change: -8000, reason: 'Paid' },
      { target: 'unallocated', change: 1250, reason: 'Bonus' },
      { target: 'health', change: -10, reason: 'Hurt' },
    ]);
    expect(event.choices[0].rows).toBeUndefined();
  });

  it('refuses a stat change that is not a whole number', () => {
    const { problems } = fromForm(form([{ kind: 'stat', target: 'health', amount: '2.5', reason: 'x' }]));
    expect(problems).toEqual([{ field: 'choices[0].effects', message: 'Effect 1: stat changes are whole numbers.' }]);
  });
});
