import { useCallback, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { SplitChart, WorthChart } from '../charts/charts.jsx';
import { Button, Card, ConfirmDialog, LoadError, Loading, Message, ProgressBar } from '../components/ui.jsx';
import Tiger from '../components/tiger/Tiger.jsx';
import { api } from '../lib/api.js';
import { formatMoney, formatMoneyChange } from '../lib/format.js';
import { useLoad } from '../lib/useLoad.js';
import { GoalProgress } from './Dashboard.jsx';

function Evaluation({ evaluation, petState }) {
  return (
    <Card title="Your evaluation">
      <div className="grid gap-6 md:grid-cols-[auto_1fr] md:items-center">
        <div className="mx-auto w-56 text-center">
          <Tiger state={petState} className="mx-auto w-40" />
          <p className="text-5xl font-extrabold">{evaluation.score}<span className="text-2xl font-bold text-ink-soft"> / {evaluation.maxScore}</span></p>
          <p className="font-display text-2xl font-bold text-leaf">{evaluation.level}</p>
        </div>
        <div>
          <p className="mb-4 text-lg">{evaluation.message}</p>
          <ul className="grid gap-3">
            {evaluation.parts.map((p) => (
              <li key={p.id}>
                <ProgressBar label={p.label} percent={(p.points / p.max) * 100} valueText={`${p.points} of ${p.max}`} />
                <p className="text-sm text-ink-soft">{p.reason}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="mt-5"><Message title="Try this next">{evaluation.tip}</Message></div>
    </Card>
  );
}

function Figures({ title, rows, total }) {
  return (
    <Card title={title}>
      <dl>
        {rows.map(([label, amount]) => (
          <div key={label} className="flex justify-between gap-4 border-b border-sand py-2">
            <dt>{label}</dt><dd className="font-bold tabular-nums">{formatMoney(amount)}</dd>
          </div>
        ))}
        <div className="flex justify-between gap-4 pt-3 text-lg font-bold">
          <dt>{total[0]}</dt><dd className="tabular-nums">{formatMoney(total[1])}</dd>
        </div>
      </dl>
    </Card>
  );
}

function ReportBody({ report, petState }) {
  const { totals, closing, averages } = report;
  return (
    <>
      <Evaluation evaluation={report.evaluation} petState={petState} />
      <div className="grid gap-5 md:grid-cols-2">
        <Figures
          title="Where it went"
          rows={[['Needs', totals.needs], ['Wants', totals.wants], ['Added to savings', totals.savings], ['Invested', totals.invested], ['Loan repayments', totals.repayments]]}
          total={['Salary received', totals.salary]}
        />
        <Figures
          title="What you have now"
          rows={[['Savings', closing.savings], ['Investments', closing.investments], ['Not budgeted yet', closing.unallocated], ['Debt', -closing.debt]]}
          total={['Net worth', closing.netWorth]}
        />
      </div>
      <Card>
        <p className="mb-4 text-lg">
          Your net worth changed by <strong>{formatMoneyChange(report.netWorthChange)}</strong>. On average, your tiger had{' '}
          <strong>{averages.health} health</strong> and <strong>{averages.happiness} happiness</strong>.
        </p>
        <GoalProgress goal={report.goal} />
      </Card>
      <div className="grid gap-5 lg:grid-cols-2">
        <WorthChart records={report.records} />
        <SplitChart records={report.records} />
      </div>
    </>
  );
}

function useReport(type) {
  const { gameId } = useParams();
  const load = useCallback(async () => {
    const [game, report] = await Promise.all([api.getGame(gameId), api.getReport(gameId, type)]);
    return { game, report };
  }, [gameId, type]);
  return { gameId, ...useLoad(load) };
}

export function YearlyReport() {
  const { gameId, status, data, error, retry } = useReport('yearly');
  const navigate = useNavigate();
  const [busy, setBusy] = useState(null);
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState(null);

  if (status === 'loading') return <Loading text="Adding up your year…" />;
  if (status === 'error') return <LoadError error={error} onRetry={retry} />;

  async function choose(name, action, destination) {
    setBusy(name);
    setProblem(null);
    try {
      await action(gameId);
      navigate(destination, { replace: true });
    } catch (e) {
      setProblem(e.message);
      setBusy(null);
      setAsking(false);
    }
  }

  const { report, game } = data;
  return (
    <div className="grid gap-5">
      <div>
        <h1 className="text-4xl font-extrabold">Year {report.year} report</h1>
        <p className="text-lg text-ink-soft">Months {report.fromMonth} to {report.toMonth}</p>
      </div>
      <ReportBody report={report} petState={game.petState} />
      <Card title="What would you like to do?">
        <p className="mb-4">Keep playing to start month {report.toMonth + 1}, or finish here and see your final report.</p>
        <div className="flex flex-wrap gap-3">
          <Button busy={busy === 'keep'} disabled={busy !== null} onClick={() => choose('keep', api.keepPlaying, `/games/${gameId}`)}>Keep playing</Button>
          <Button variant="secondary" disabled={busy !== null} onClick={() => setAsking(true)}>Finish game</Button>
        </div>
        {problem && <div className="mt-4"><Message tone="warn" live title="That didn't work">{problem}</Message></div>}
      </Card>
      <ConfirmDialog
        open={asking} title="Finish this game?" confirmLabel="Finish game" cancelLabel="Not yet" busy={busy === 'finish'}
        onCancel={() => setAsking(false)} onConfirm={() => choose('finish', api.finishGame, `/games/${gameId}/game-over`)}
      >
        <p>You won't be able to play more months in it. You can still read your final report.</p>
      </ConfirmDialog>
    </div>
  );
}

export function FinalReport() {
  const { status, data, error, retry } = useReport('final');
  if (status === 'loading') return <Loading text="Adding up your whole game…" />;
  if (status === 'error') return <LoadError error={error} onRetry={retry} />;
  const { report, game } = data;
  return (
    <div className="grid gap-5">
      <div>
        <h1 className="text-4xl font-extrabold">Final report</h1>
        <p className="text-lg text-ink-soft">All {report.toMonth} months</p>
      </div>
      <ReportBody report={report} petState={game.petState} />
      <div><Button to="/">Main menu</Button></div>
    </div>
  );
}
