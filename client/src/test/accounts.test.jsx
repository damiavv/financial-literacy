import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';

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

describe('accounts', () => {
  it("shows the server's message when a login fails", async () => {
    answers['POST /auth/login'] = [401, { error: "That username and password don't match. Please try again." }];
    open('/login');
    await type('Username', 'ali');
    await type('Password', 'wrong-password');
    await click('Log in');
    expect(await screen.findByText(/don't match/)).toBeInTheDocument();
  });

  it('checks the form before sending, and moves to the first problem', async () => {
    open('/register');
    await type('Username', 'ali');
    await type('Email', 'nope');
    await type('Password', 'é'.repeat(40));
    await click('Create account');
    expect(screen.getByLabelText('Email')).toHaveFocus();
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription(/too long/);
    expect(screen.getByLabelText('Password again')).toHaveAccessibleDescription(/don't match/);
    expect(sent).toEqual([]);
  });

  it('registers, then asks the player to log in', async () => {
    answers['POST /auth/register'] = [201, {}];
    open('/register');
    await type('Username', 'ali');
    await type('Email', 'ali@example.com');
    await type('Password', 'tiger-stripes');
    await type('Password again', 'tiger-stripes');
    await click('Create account');
    expect(await screen.findByText(/Your account is ready/)).toBeInTheDocument();
    expect(bodyOf('POST /auth/register')).toEqual({ username: 'ali', email: 'ali@example.com', password: 'tiger-stripes' });
  });

  it('uses the token from the reset link', async () => {
    answers['POST /auth/reset-password'] = [200, { message: 'Your password is changed.' }];
    open('/reset-password#token=abc123');
    await type('New password', 'tiger-stripes');
    await type('New password again', 'tiger-stripes');
    await click('Save password');
    expect(await screen.findByText('Your password is changed.')).toBeInTheDocument();
    expect(bodyOf('POST /auth/reset-password')).toEqual({ token: 'abc123', password: 'tiger-stripes' });
  });

  it('logs out', async () => {
    answers['GET /account'] = [200, { username: 'ali', email: 'ali@example.com', role: 'player' }];
    answers['POST /auth/logout'] = [204];
    open('/account');
    await userEvent.click(await screen.findByRole('button', { name: 'Log out' }));
    expect(await screen.findByRole('heading', { name: 'Pawket' })).toBeInTheDocument();
  });

  it.each([['admin', 1], ['player', 0]])('shows the life events link to an admin only (%s)', async (role, links) => {
    answers['GET /account'] = [200, { username: 'ali', email: 'ali@example.com', role }];
    open('/account');
    await screen.findByRole('button', { name: 'Log out' });
    expect(screen.queryAllByRole('link', { name: 'Manage life events' })).toHaveLength(links);
  });
});
