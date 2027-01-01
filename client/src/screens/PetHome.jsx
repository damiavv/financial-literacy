import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import RoomScene, { SEAT } from '../components/RoomScene.jsx';
import Tiger from '../components/tiger/Tiger.jsx';
import { Button, Card, ChangeList, ConfirmDialog, LoadError, Loading, Message, MoneyCard, ProgressBar, StatBar } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { formatMoney } from '../lib/format.js';
import { PET_STATES } from '../lib/petStates.js';
import { useLoad } from '../lib/useLoad.js';
import { useSubmit } from '../lib/useSubmit.js';

const STATS = ['hunger', 'cleanliness', 'happiness', 'health'];
const PROBLEM_OF = { hunger: 'hungry', cleanliness: 'dirty', health: 'sick' };
const LAST_WEEK = 4;

const STEP_NAMES = {
  budget: 'Plan your budget',
  care: 'Care',
  event: 'Life event',
  result: 'Results',
  finished: 'Game finished',
};

/** The main screen of the game: how the tiger is, how the money is, and what to do next. */
export default function PetHome() {
  const { gameId } = useParams();
  const load = useCallback(async () => {
    // The goal and loans are extra. If they fail, the player can still carry on with the game.
    const [game, finance] = await Promise.all([api.getGame(gameId), api.getFinance(gameId).catch(() => null)]);
    return { game, finance };
  }, [gameId]);
  const { status, data, error, retry } = useLoad(load);

  return (
    <>
      <h1 className="text-3xl font-extrabold sm:text-4xl">My tiger</h1>
      {status === 'loading' && <Loading />}
      {status === 'error' && <LoadError error={error} onRetry={retry} />}
      {status === 'ready' && <Home key={gameId} {...data} onRefresh={retry} />}
    </>
  );
}

/** What just changed when another screen, such as the shop, sends the player back here. */
function useArrival() {
  const { state, pathname } = useLocation();
  const navigate = useNavigate();
  const [arrival] = useState(state);
  // Forget it straight away, so refreshing the page does not show the same changes again.
  useEffect(() => {
    if (state) navigate(pathname, { replace: true, state: null });
  }, [state, pathname, navigate]);
  return arrival;
}

function Home({ game: loaded, finance, onRefresh }) {
  const arrival = useArrival();
  const [game, setGame] = useState(loaded);
  const [latest, setLatest] = useState(arrival?.changes?.length ? { title: 'What changed', changes: arrival.changes } : null);
  const [asking, setAsking] = useState(false);

  const { submit, busy, problem } = useSubmit(async () => {
    const { week } = game;
    try {
      const result = await api.endWeek(game.id, week);
      setGame(result.game);
      setLatest({ title: `Week ${week} is over`, changes: result.statChanges });
    } finally {
      setAsking(false);
    }
  });

  // Only the last week asks first, because it also ends the whole Care step.
  const needsCare = game.problems.filter((name) => name === 'hungry' || name === 'dirty');
  const endWeek = () => (game.week === LAST_WEEK && needsCare.length > 0 ? setAsking(true) : submit());

  const changeOf = (stat) => (latest?.changes ?? []).filter((c) => c.target === stat).reduce((total, c) => total + c.change, 0);

  return (
    <>
      <p className="mb-4 font-display text-lg font-semibold text-ink-soft">
        Month {game.month} · {STEP_NAMES[game.step]}{game.step === 'care' && `, week ${game.week} of ${LAST_WEEK}`}
      </p>

      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr] lg:items-start">
        <div className="grid min-w-0 gap-4">
          <TigerRoom state={game.petState} reaction={arrival?.reaction} />
          <Condition petState={game.petState} problems={game.problems} />
          {latest && <Changes key={latest.title} {...latest} />}
        </div>

        <div className="grid min-w-0 gap-4">
          <Card title="How it feels">
            <div className="grid gap-3">
              {STATS.map((stat) => (
                <StatBar key={stat} stat={stat} value={game.stats[stat]} change={changeOf(stat)} low={game.problems.includes(PROBLEM_OF[stat])} />
              ))}
            </div>
          </Card>
          <Money game={game} finance={finance} />
        </div>
      </div>

      {/* Stays at the bottom of the screen, so the next step is always in reach. */}
      <div className="sticky bottom-0 z-1 -mx-4 mt-5 grid gap-3 border-t-2 border-line bg-page px-4 py-3 sm:-mx-6 sm:px-6">
        {problem && (
          <Message tone="bad" live title="That didn't work">
            <p>{problem}</p>
            <button type="button" onClick={onRefresh} className="min-h-11 font-bold underline">Refresh this page</button>
          </Message>
        )}
        <div className="mx-auto flex w-full max-w-2xl flex-wrap gap-3 *:flex-1"><NextStep game={game} busy={busy} onEndWeek={endWeek} /></div>
      </div>

      <ConfirmDialog
        open={asking} title={`Your tiger is still ${needsCare.join(' and ')}`} confirmLabel="Finish care anyway" busy={busy}
        onConfirm={submit} onCancel={() => setAsking(false)}
      >
        <p>This ends Care for the month, and you can't come back to it. You can still visit the shop first.</p>
      </ConfirmDialog>
    </>
  );
}

function TigerRoom({ state, reaction }) {
  const [pets, setPets] = useState(0);
  return (
    <div className="relative overflow-hidden rounded-card border-3 border-ink bg-[#e9b48a] shadow-[4px_5px_0_var(--color-ink)]">
      <RoomScene />
      <button type="button" onClick={() => setPets((n) => n + 1)} aria-label={`${PET_STATES[state].alt}. Pet your tiger`} className="absolute block rounded-full" style={SEAT}>
        <Tiger decorative state={state} reaction={pets > 0 ? 'cheer' : reaction} reactionKey={pets} className="w-full" />
      </button>
      <p role="status" className="sr-only">{pets > 0 ? 'Your tiger loves that!' : ''}</p>
    </div>
  );
}

/** Every problem at once, in words, because the tiger can only show one of them. */
function Condition({ petState, problems }) {
  const shown = problems.length > 0 ? problems : [petState];
  return (
    <ul aria-label="How your tiger is" className={`grid gap-1 rounded-2xl border-2 p-3 sm:p-4 ${problems.length > 0 ? 'border-warn bg-warn-soft text-warn' : 'border-good bg-good-soft text-good'}`}>
      {shown.map((name) => (
        <li key={name}>
          <span aria-hidden="true">{PET_STATES[name].icon}</span> <strong>{PET_STATES[name].label}.</strong> {PET_STATES[name].meaning}
        </li>
      ))}
    </ul>
  );
}

function Changes({ title, changes }) {
  const section = useRef(null);
  const heading = useRef(null);
  // Takes the player to what happened. The bottom margin keeps it clear of the button bar.
  useEffect(() => {
    heading.current.focus({ preventScroll: true });
    section.current.scrollIntoView?.({ block: 'nearest' });
  }, []);
  return (
    <section ref={section} className="scroll-mt-4 scroll-mb-28 rounded-card border-2 border-line bg-paper p-4 shadow-card sm:p-6">
      <h2 ref={heading} tabIndex={-1} className="mb-3 text-xl font-bold sm:text-2xl">{title}</h2>
      {changes.length > 0 ? <ChangeList changes={changes} /> : <p>Nothing changed this time.</p>}
    </section>
  );
}

function Money({ game, finance }) {
  const { money } = game;
  return (
    <Card title="Your money">
      <div className="grid gap-4">
        {money.unallocated > 0 && (
          <p className="rounded-2xl bg-marigold-soft p-3">
            <strong>{formatMoney(money.unallocated)}</strong> {game.step === 'budget' ? 'is waiting for your budget.' : 'is waiting for next month’s budget.'}
          </p>
        )}
        <div className="grid grid-cols-2 gap-3">
          <MoneyCard label="Needs" amount={money.needs} />
          <MoneyCard label="Wants" amount={money.wants} />
          <MoneyCard label="Savings" amount={money.savings} className="col-span-2" />
        </div>
        {finance ? <GoalAndLoans game={game} finance={finance} /> : <p className="text-ink-soft">We couldn't load your goal and loans. You can still carry on.</p>}
        <div className="flex flex-wrap gap-3">
          <Button to={`/games/${game.id}/finance`} variant="secondary">Finance</Button>
          <Button to={`/games/${game.id}/dashboard`} variant="secondary">Dashboard</Button>
          <Button to={`/games/${game.id}/transactions`} variant="secondary">Income and spending</Button>
        </div>
      </div>
    </Card>
  );
}

function GoalAndLoans({ game, finance }) {
  const { goal, totalDebt, nextRepayment } = finance;
  // Goals can only be set while budgeting.
  const setGoal = (text) => game.step === 'budget' && (
    <Link to={`/games/${game.id}/finance`} className="inline-flex min-h-11 items-center font-bold underline">{text}</Link>
  );
  return (
    <>
      {!goal && <p>No savings goal yet. {setGoal('Set a goal')}</p>}
      {goal?.reached && <p><strong className="text-good">✓ Goal reached!</strong> You saved {formatMoney(goal.target)}. {setGoal('Set a new goal')}</p>}
      {goal && !goal.reached && (
        <ProgressBar label="Savings goal" percent={goal.percent} valueText={`${formatMoney(goal.saved)} of ${formatMoney(goal.target)}`} />
      )}
      {totalDebt > 0 && (
        <p>You owe <strong>{formatMoney(totalDebt)}</strong>. Next repayment: <strong>{formatMoney(nextRepayment)}</strong>, taken from your next salary.</p>
      )}
    </>
  );
}

function NextStep({ game, busy, onEndWeek }) {
  const path = `/games/${game.id}`;
  if (game.step === 'care') {
    return (
      <>
        <Button to={`${path}/shop`}>Open shop</Button>
        <Button variant="accent" busy={busy} onClick={onEndWeek}>{game.week === LAST_WEEK ? 'Finish care' : 'Next week'}</Button>
      </>
    );
  }
  if (game.yearlyReportDue) {
    return (
      <>
        <Button to={`${path}/reports/yearly`} variant="accent">See your yearly report</Button>
        <Button to={`${path}/result`} variant="secondary">See this month's results</Button>
      </>
    );
  }
  if (game.step === 'budget') return <Button to={`${path}/budget`}>Plan your budget</Button>;
  if (game.step === 'event') return <Button to={`${path}/event`}>See what happens this month</Button>;
  if (game.step === 'result') return <Button to={`${path}/result`}>See this month's results</Button>;
  return <Button to={`${path}/game-over`}>See your final report</Button>;
}
