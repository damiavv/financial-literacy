import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button, LoadError, Loading, Message } from '../components/ui.jsx';
import Tiger from '../components/tiger/Tiger.jsx';
import RoomScene, { SEAT } from '../components/RoomScene.jsx';
import { api } from '../lib/api.js';
import { useLoad } from '../lib/useLoad.js';

const STEP_LABELS = {
  budget: 'Plan your budget', care: 'Care for your tiger', event: 'Something happened',
  result: 'See your results', finished: 'Finished',
};

function Scene() {
  const [cheers, setCheers] = useState(0);
  return (
    <div className="relative overflow-hidden rounded-card border-3 border-ink bg-[#e9b48a] shadow-[4px_5px_0_var(--color-ink)]">
      <RoomScene />
      <button type="button" onClick={() => setCheers((n) => n + 1)} aria-label="Pet the tiger" className="absolute block rounded-full" style={SEAT}>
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
