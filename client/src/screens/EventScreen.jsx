import { useCallback, useId, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Button, Card, LoadError, Loading, Message } from '../components/ui.jsx';
import Tiger from '../components/tiger/Tiger.jsx';
import { eventsApi } from '../lib/eventsApi.js';
import { useLoad } from '../lib/useLoad.js';
import { CATEGORY_NAMES } from './AdminEvents.jsx';

/** This month's life event: three choices. The server says which ones the player can afford. */
export default function EventScreen() {
  const { gameId } = useParams();
  const load = useCallback(() => eventsApi.getEvent(gameId), [gameId]);
  const { status, data, error, retry } = useLoad(load);

  if (status === 'loading') return <Loading text="Something is happening…" />;
  if (status === 'error') return <LoadError error={error} onRetry={retry} />;
  return <Choices gameId={gameId} data={data} />;
}

function Choices({ gameId, data }) {
  const navigate = useNavigate();
  const [choosing, setChoosing] = useState(null);
  const [failure, setFailure] = useState(null);
  const { event, choices, month, petState } = data;

  async function choose(choice) {
    if (choosing) return; // a second click while the first is on its way does nothing
    setChoosing(choice.id);
    setFailure(null);
    try {
      await eventsApi.choose(gameId, choice.id);
      navigate(`/games/${gameId}/result`, { replace: true });
    } catch (err) {
      setFailure(err.message);
      setChoosing(null);
    }
  }

  return (
    <div className="rise-in mx-auto grid max-w-3xl gap-5">
      <p className="font-display text-lg font-semibold text-ink-soft">Month {month} · Life event</p>

      <Card className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-center">
        <div className="mx-auto grid aspect-square w-40 place-items-center rounded-full bg-marigold-soft">
          <Tiger state={petState} className="w-32" />
        </div>
        <div className="min-w-0">
          <span className="inline-flex rounded-full border-2 border-line bg-sand px-2 text-sm font-bold">{CATEGORY_NAMES[event.category] ?? event.category}</span>
          <h1 className="mt-2 text-3xl font-extrabold break-words sm:text-4xl">{event.title}</h1>
          <p className="mt-1 text-lg break-words">{event.description}</p>
        </div>
      </Card>

      <h2 className="text-2xl font-bold">What will you do?</h2>
      {failure && <Message tone="bad" live title="That didn't work">{failure}</Message>}

      <ul className="grid gap-3">
        {choices.map((choice) => (
          <li key={choice.id}>
            <ChoiceButton choice={choice} busy={choosing === choice.id} locked={choosing !== null} onChoose={() => choose(choice)} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChoiceButton({ choice, busy, locked, onChoose }) {
  const id = useId();
  const detail = choice.available ? choice.note : choice.unavailableReason;
  return (
    <div className={`grid gap-2 rounded-card border-2 p-3 ${choice.available ? 'border-line bg-paper' : 'border-dashed border-line bg-sand/60'}`}>
      <Button
        variant={choice.free ? 'secondary' : 'primary'}
        className="w-full flex-wrap"
        disabled={!choice.available || locked}
        busy={busy}
        aria-describedby={detail ? `${id}-detail` : undefined}
        onClick={onChoose}
      >
        <span>{choice.label}</span>
        {choice.free && <span className="rounded-full border-2 border-current px-2 text-sm">Free</span>}
      </Button>
      {detail && (
        <p id={`${id}-detail`} className={`flex gap-2 px-1 text-sm ${choice.available ? 'text-ink-soft' : 'font-bold text-warn'}`}>
          {!choice.available && <span aria-hidden="true">!</span>}
          <span>{choice.available ? detail : `Not available: ${detail}`}</span>
        </p>
      )}
    </div>
  );
}
