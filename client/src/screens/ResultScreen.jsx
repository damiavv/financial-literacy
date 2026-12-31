import { useCallback, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Button, Card, ChangeList, LoadError, Loading, Message, MoneyCard, StatBar } from '../components/ui.jsx';
import Tiger from '../components/tiger/Tiger.jsx';
import { eventsApi } from '../lib/eventsApi.js';
import { formatMoney } from '../lib/format.js';
import { PET_STATES } from '../lib/petStates.js';
import { useLoad } from '../lib/useLoad.js';

const STATS = ['hunger', 'cleanliness', 'happiness', 'health'];

/** The end of the month: what the player chose, what changed and why, and the lesson. */
export default function ResultScreen() {
  const { gameId } = useParams();
  const load = useCallback(() => eventsApi.getResult(gameId), [gameId]);
  const { status, data, error, retry } = useLoad(load);

  if (status === 'loading') return <Loading text="Adding up your month…" />;
  if (status === 'error') return <LoadError error={error} onRetry={retry} />;
  return <Result gameId={gameId} result={data} />;
}

function Result({ gameId, result }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(null);
  const { event, choice, moneyChanges, statChanges, stats, money, petState } = result;
  const changes = [...moneyChanges, ...statChanges];
  const statChange = (stat) => statChanges.filter((c) => c.target === stat).reduce((total, c) => total + c.change, 0);
  const pet = PET_STATES[petState];

  async function nextMonth() {
    setBusy(true);
    setFailure(null);
    try {
      await eventsApi.nextMonth(gameId);
      navigate(`/games/${gameId}`);
    } catch (err) {
      setFailure(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="rise-in mx-auto grid max-w-4xl gap-5">
      <div>
        <p className="font-display text-lg font-semibold text-ink-soft">End of month {result.month}</p>
        <h1 className="text-3xl font-extrabold break-words sm:text-4xl">{event.title}</h1>
      </div>

      <Card title="What you chose">
        <p className="text-lg font-bold break-words">{choice.label}</p>
        <p className="mt-1 text-lg break-words">{choice.resultText}</p>
      </Card>

      {result.goalReached && (
        <Message tone="good" live title="Savings goal reached!">Your tiger is extra happy. Well done for saving steadily.</Message>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        <Card title="What changed">
          {changes.length > 0
            ? <ChangeList changes={changes} />
            : <p>Nothing changed this time.</p>}
        </Card>

        <Card title="Your tiger now">
          <div className="grid gap-4">
            <div className="flex items-center gap-4">
              <div className="grid aspect-square w-28 shrink-0 place-items-center rounded-full bg-marigold-soft">
                <Tiger state={petState} className="w-24" />
              </div>
              {pet && (
                <p>
                  <span className="font-bold"><span aria-hidden="true">{pet.icon}</span> {pet.label}.</span> {pet.meaning}
                </p>
              )}
            </div>
            {STATS.map((stat) => <StatBar key={stat} stat={stat} value={stats[stat]} change={statChange(stat)} />)}
          </div>
        </Card>
      </div>

      <Card title="Your money now">
        <div className="grid gap-3 sm:grid-cols-3">
          <MoneyCard label="Needs" amount={money.needs} />
          <MoneyCard label="Wants" amount={money.wants} />
          <MoneyCard label="Savings" amount={money.savings} />
        </div>
        {money.unallocated > 0 && (
          <p className="mt-3">You also have money waiting to be budgeted next month: <strong>{formatMoney(money.unallocated)}</strong>.</p>
        )}
      </Card>

      <Message title="Lesson">{choice.lesson}</Message>

      {failure && <Message tone="bad" live title="That didn't work">{failure}</Message>}
      <div className="flex flex-wrap gap-3">
        {result.yearlyReportDue
          ? <Button to={`/games/${gameId}/reports/yearly`} variant="accent">See your yearly report</Button>
          : <Button busy={busy} onClick={nextMonth}>Next month</Button>}
        <Button to={`/games/${gameId}/dashboard`} variant="secondary">Dashboard</Button>
      </div>
    </div>
  );
}
