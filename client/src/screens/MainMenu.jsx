import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button, LoadError, Loading, Message } from '../components/ui.jsx';
import Tiger from '../components/tiger/Tiger.jsx';
import { api } from '../lib/api.js';
import { useLoad } from '../lib/useLoad.js';

const STEP_LABELS = {
  budget: 'Plan your budget', care: 'Care for your tiger', event: 'Something happened',
  result: 'See your results', finished: 'Finished',
};

function Scene() {
  const [cheers, setCheers] = useState(0);
  return (
    <div className="relative isolate overflow-hidden rounded-card border-2 border-line bg-[#cfe6e4]">
      <svg viewBox="0 0 600 460" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 -z-10 size-full" aria-hidden="true">
        <circle cx="486" cy="92" r="46" fill="#f5b041" />
        <g fill="#fffaf0"><path d="M60 120q8 -30 40 -24q18 -26 46 -8q34 -6 36 24q2 14 -14 14H72q-14 0 -12 -6z" /><path d="M336 66q6 -20 27 -16q14 -18 32 -5q24 -3 25 17q0 9 -10 9h-66q-9 0 -8 -5z" /></g>
        <path d="M0 300q130 -90 290 -30t310 -40v230H0z" fill="#9cc79a" />
        <path d="M0 370q170 -70 330 -26t270 -20v136H0z" fill="#4f8f63" />
        <g fill="none" stroke="#24573f" strokeWidth="7" strokeLinecap="round"><path d="M52 460q4 -60 -18 -92M64 460q0 -56 24 -84M540 460q-2 -54 22 -84M526 460q0 -46 -22 -70" /></g>
      </svg>
      <button type="button" onClick={() => setCheers((n) => n + 1)} aria-label="Pet the tiger" className="mx-auto block w-[min(78%,24rem)] pt-10 pb-3">
        <Tiger decorative state="happy" reaction={cheers ? 'cheer' : undefined} reactionKey={cheers} className="w-full" />
      </button>
      <p role="status" className="sr-only">{cheers > 0 ? 'Your tiger loves that!' : ''}</p>
    </div>
  );
}

function SavedGames({ games }) {
  if (!games.length) return <p className="text-ink-soft">No saved games yet. Start one to meet your tiger.</p>;
  return (
    <div>
      <h2 className="mb-2 text-xl font-bold">Your games</h2>
      <ul className="grid gap-2">
        {games.map((g) => (
          <li key={g.id}>
            <Button to={g.step === 'finished' ? `/games/${g.id}/game-over` : `/games/${g.id}`} variant="secondary" className="w-full justify-between!">
              <span>Month {g.month}</span>
              <span className="text-base font-medium text-ink-soft">{g.yearlyReportDue ? 'Yearly report ready' : STEP_LABELS[g.step]}</span>
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function MainMenu() {
  const navigate = useNavigate();
  const games = useLoad(api.listGames);
  const [starting, setStarting] = useState(false);
  const [problem, setProblem] = useState(null);

  async function startGame() {
    setStarting(true);
    setProblem(null);
    try {
      const game = await api.createGame();
      navigate(`/games/${game.id}`);
    } catch (error) {
      setProblem(error.message);
      setStarting(false);
    }
  }

  const loggedOut = games.status === 'error' && games.error.status === 401;

  return (
    <div className="grid items-center gap-6 lg:grid-cols-[1.15fr_1fr] lg:gap-10">
      <Scene />
      <div className="grid gap-5">
        <div>
          <h1 className="text-5xl font-extrabold text-leaf sm:text-6xl">Pawket</h1>
          <p className="mt-2 max-w-prose text-lg">Look after your tiger by looking after its money. Budget each month, save for surprises, and see how your choices make it feel.</p>
        </div>
        {games.status === 'loading' && <Loading />}
        {games.status === 'error' && !loggedOut && <LoadError error={games.error} onRetry={games.retry} />}
        {loggedOut && (
          <div className="flex flex-wrap gap-3">
            <Button to="/login">Log in</Button>
            <Button to="/register" variant="secondary">Create an account</Button>
            <Button to="/how-to-play" variant="secondary">How to play</Button>
          </div>
        )}
        {games.status === 'ready' && (
          <>
            <div className="flex flex-wrap gap-3">
              <Button onClick={startGame} busy={starting}>New game</Button>
              <Button to="/how-to-play" variant="accent">How to play</Button>
            </div>
            {problem && <Message tone="warn" live title="We couldn't start a game">{problem}</Message>}
            <SavedGames games={games.data.games} />
          </>
        )}
      </div>
    </div>
  );
}
