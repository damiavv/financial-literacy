import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';
import { StatBar } from '../components/ui.jsx';
import Tiger from '../components/tiger/Tiger.jsx';
import { PET_STATES } from '../lib/petStates.js';

// Load the chart screens first: importing the chart library is slower than findBy's wait.
beforeAll(async () => {
  await import('../screens/Reports.jsx');
}, 30_000);

// Sends the app's real fetch calls to a fresh sample server, so api.js is tested too.
let server;
beforeEach(async () => {
  vi.resetModules();
  server = await import('../sample/server.js');
  vi.stubGlobal('fetch', async (url, { method }) => {
    try {
      const data = await server.handleSampleRequest(method, url.replace('/api', ''));
      return new Response(JSON.stringify(data), { status: 200 });
    } catch (error) {
      return new Response(JSON.stringify({ error: error.message }), { status: error.status ?? 500 });
    }
  });
});

const open = (path) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
const failWith = (status, body = {}) => vi.stubGlobal('fetch', async () => new Response(JSON.stringify(body), { status }));

describe('Tiger', () => {
  it.each(Object.entries(PET_STATES))('describes the %s state in words', (state, info) => {
    render(<Tiger state={state} />);
    expect(screen.getByRole('img', { name: info.alt })).toBeInTheDocument();
  });
});

describe('StatBar', () => {
  it('calls hunger "Fullness" and says when it is low', () => {
    render(<StatBar stat="hunger" value={30} change={-10} low />);
    expect(screen.getByText(/Fullness/)).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '30 (−10) · Low');
  });
});

describe('main menu', () => {
  it('lists saved games and starts a new one', async () => {
    open('/');
    expect(await screen.findByRole('link', { name: /Month 24/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'New game' }));
    expect(await screen.findByRole('heading', { name: 'My tiger' })).toBeInTheDocument();
  });

  it('offers login when logged out', async () => {
    failWith(401);
    open('/');
    expect(await screen.findByRole('link', { name: 'Log in' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'New game' })).not.toBeInTheDocument();
  });
});

describe('dashboard', () => {
  it('can show a chart as a table', async () => {
    open('/games/1/dashboard');
    await userEvent.click((await screen.findAllByRole('button', { name: 'Show table' }))[0]);
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(13);
    await userEvent.click(screen.getByRole('radio', { name: 'All months' }));
    expect(within(table).getAllByRole('row')).toHaveLength(25);
  });

  it('works with no goal set', async () => {
    open('/games/2/dashboard');
    expect(await screen.findByText(/No goal set/)).toBeInTheDocument();
  });

  it('works for a brand new game', async () => {
    const game = await server.handleSampleRequest('POST', '/games');
    open(`/games/${game.id}/dashboard`);
    expect(await screen.findByText(/Your charts start next month/)).toBeInTheDocument();
  });

  it('explains a missing game', async () => {
    open('/games/999/dashboard');
    expect(await screen.findByText("We couldn't find this game.")).toBeInTheDocument();
  });

  it('never shows server error details', async () => {
    failWith(500, { error: 'SQLITE_ERROR: no such table' });
    open('/games/1/dashboard');
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.queryByText(/SQLITE/)).not.toBeInTheDocument();
  });
});

describe('reports', () => {
  it('keeps playing after a yearly report', async () => {
    open('/games/1/reports/yearly');
    expect(await screen.findByRole('heading', { name: 'Year 2 report' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Keep playing' }));
    expect(await screen.findByRole('heading', { name: 'My tiger' })).toBeInTheDocument();
    expect(await server.handleSampleRequest('GET', '/games/1')).toMatchObject({ month: 25, step: 'budget' });
  });

  it('asks before finishing, then shows game over and the final report', async () => {
    open('/games/1/reports/yearly');
    await userEvent.click(await screen.findByRole('button', { name: 'Finish game' }));
    const dialog = screen.getByRole('dialog', { name: 'Finish this game?' });
    expect(await server.handleSampleRequest('GET', '/games/1')).toMatchObject({ step: 'result' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Finish game' }));
    expect(await screen.findByRole('heading', { name: "That's a wrap!" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'See your final report' }));
    expect(await screen.findByRole('heading', { name: 'Final report' })).toBeInTheDocument();
  });

  it('refuses reports that are not ready', async () => {
    open('/games/2/reports/yearly');
    expect(await screen.findByText(/after every 12th month/)).toBeInTheDocument();
  });

  it('refuses game over while the game is still going', async () => {
    open('/games/1/game-over');
    expect(await screen.findByText(/still going/)).toBeInTheDocument();
  });
});
