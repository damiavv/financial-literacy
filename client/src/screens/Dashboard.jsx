import { useCallback, useState } from 'react';
import { useParams } from 'react-router';
import { PetChart, SplitChart, WorthChart } from '../charts/charts.jsx';
import { Button, Card, LoadError, Loading, MoneyCard, ProgressBar } from '../components/ui.jsx';
import Tiger from '../components/tiger/Tiger.jsx';
import { api } from '../lib/api.js';
import { formatMoney } from '../lib/format.js';
import { useLoad } from '../lib/useLoad.js';

export function GoalProgress({ goal }) {
  if (!goal) return <p>No goal set. You can choose one when you plan your budget.</p>;
  return (
    <>
      <ProgressBar label="Savings goal" percent={goal.percent} valueText={`${formatMoney(goal.saved)} of ${formatMoney(goal.target)}`} />
      {goal.reached && <p className="mt-2 font-bold text-good">✓ Goal reached{goal.monthReached ? ` in month ${goal.monthReached}` : ''}</p>}
    </>
  );
}

const RANGES = [['year', 'Last 12 months'], ['all', 'All months']];

export default function Dashboard() {
  const { gameId } = useParams();
  const [range, setRange] = useState('year');
  const load = useCallback(async () => {
    const [game, finance, history] = await Promise.all([api.getGame(gameId), api.getFinance(gameId), api.getHistory(gameId)]);
    return { game, finance, records: history.records };
  }, [gameId]);
  const { status, data, error, retry } = useLoad(load);

  if (status === 'loading') return <Loading />;
  if (status === 'error') return <LoadError error={error} onRetry={retry} />;

  const { game, finance, records } = data;
  const shown = range === 'year' ? records.slice(-12) : records;

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-4xl font-extrabold">Dashboard</h1>
          <p className="text-lg text-ink-soft">Month {game.month}</p>
        </div>
        {game.yearlyReportDue && <Button to={`/games/${gameId}/reports/yearly`} variant="accent">See your yearly report</Button>}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.3fr_2fr]">
        <Card className="flex items-center gap-4">
          <Tiger state={game.petState} className="w-20 shrink-0 sm:w-32" />
          <div className="min-w-0">
            <p className="font-bold text-ink-soft">Net worth</p>
            <p className="text-3xl font-extrabold whitespace-nowrap sm:text-4xl">{formatMoney(finance.netWorth)}</p>
            <p className="text-sm text-ink-soft">Everything you have, minus what you owe</p>
          </div>
        </Card>
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <MoneyCard label="Savings" amount={finance.savings} />
          <MoneyCard label="Investments" amount={finance.totalInvestments} />
          <MoneyCard label="Debt" amount={finance.totalDebt} note={finance.totalDebt === 0 ? 'Nothing owed' : undefined} />
          <MoneyCard label="Not budgeted yet" amount={finance.unallocated} />
        </div>
      </div>

      <Card><GoalProgress goal={finance.goal} /></Card>

      {records.length === 0 ? (
        <Card title="Your charts start next month">
          <p>Finish your first month to see how your money and your tiger are doing.</p>
          <Button to={`/games/${gameId}`} className="mt-4">Back to your tiger</Button>
        </Card>
      ) : (
        <>
          {records.length > 12 && (
            <fieldset className="flex flex-wrap items-center gap-2">
              <legend className="sr-only">Months shown in the charts</legend>
              {RANGES.map(([value, label]) => (
                <label key={value} className="flex min-h-11 cursor-pointer items-center rounded-xl border-2 border-line bg-paper px-4 font-bold has-checked:border-leaf has-checked:bg-leaf has-checked:text-paper has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-leaf">
                  <input type="radio" name="range" value={value} checked={range === value} onChange={() => setRange(value)} className="sr-only" />
                  {label}
                </label>
              ))}
            </fieldset>
          )}
          <div className="grid gap-5 lg:grid-cols-2">
            <WorthChart records={shown} className="lg:col-span-2" />
            <SplitChart records={shown} />
            <PetChart records={shown} />
          </div>
        </>
      )}
    </div>
  );
}
