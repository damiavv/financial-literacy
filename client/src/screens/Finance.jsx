import { useCallback, useState } from 'react';
import { useParams } from 'react-router';
import Field from '../components/Field.jsx';
import { Button, Card, ChangeList, ConfirmDialog, LoadError, Loading, Message, MoneyCard, ProgressBar } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { formatMoney, formatMoneyChange } from '../lib/format.js';
import { parseMoney } from '../lib/parseMoney.js';
import { useLoad } from '../lib/useLoad.js';
import { useSubmit } from '../lib/useSubmit.js';

/** Savings and the goal, loans, and investments. The server decides what is allowed. */
export default function Finance() {
  const { gameId } = useParams();
  const { status, data, error, retry } = useLoad(useCallback(() => api.getFinance(gameId), [gameId]));

  if (status === 'loading') return <Loading text="Counting your money…" />;
  if (status === 'error') return <LoadError error={error} onRetry={retry} />;
  return <FinanceDetails key={gameId} gameId={gameId} loaded={data} />;
}

function FinanceDetails({ gameId, loaded }) {
  const [finance, setFinance] = useState(loaded);
  const budgeting = finance.step === 'budget';

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-4xl font-extrabold">Finance</h1>
          <p className="text-lg text-ink-soft">Month {finance.month}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {budgeting && <Button to={`/games/${gameId}/budget`}>Plan your budget</Button>}
          <Button to={`/games/${gameId}`} variant="secondary">Back to your tiger</Button>
        </div>
      </div>

      {!budgeting && finance.step !== 'finished' && (
        <Message title="Just looking for now">You can set a goal, invest and sell while planning your budget, at the start of each month.</Message>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <MoneyCard label="Savings" amount={finance.savings} note="Also your emergency fund" />
        <MoneyCard label="Investments" amount={finance.totalInvestments} />
        <MoneyCard label="Debt" amount={finance.totalDebt} note={finance.totalDebt === 0 ? 'Nothing owed' : undefined} />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Goal gameId={gameId} finance={finance} budgeting={budgeting} onSaved={setFinance} />
        <Loans finance={finance} />
      </div>
      <Investments gameId={gameId} finance={finance} budgeting={budgeting} onSold={setFinance} />
      <Funds funds={finance.funds} lockMonths={finance.lockMonths} />
    </div>
  );
}

function Goal({ gameId, finance, budgeting, onSaved }) {
  const { goal } = finance;
  const saving = goal && !goal.reached;
  return (
    <Card title="Savings goal">
      <div className="grid gap-4">
        {!goal && <p>No goal yet. Setting one is optional, and reaching it makes your tiger extra happy.</p>}
        {saving && <ProgressBar label="Progress" percent={goal.percent} valueText={`${formatMoney(goal.saved)} of ${formatMoney(goal.target)}`} />}
        {goal?.reached && (
          <p><strong className="text-good">✓ Goal reached!</strong> You saved {formatMoney(goal.target)} in month {goal.monthReached}.</p>
        )}
        {budgeting && <GoalForm key={goal?.target} gameId={gameId} finance={finance} saving={saving} onSaved={onSaved} />}
      </div>
    </Card>
  );
}

function GoalForm({ gameId, finance, saving, onSaved }) {
  const [text, setText] = useState('');
  const { submit, busy, problem } = useSubmit(async (target) => onSaved(await api.setGoal(gameId, target)));
  const { min, max } = finance.goalRange;
  const target = parseMoney(text);
  const typed = text.trim() !== '';
  // For guidance while typing. The server makes the real check.
  const fits = target >= min && target <= max;
  const error = typed && !fits ? `Enter an amount from ${formatMoney(min)} to ${formatMoney(max)}.` : null;
  const perMonth = (months) => formatMoney(Math.ceil((target - finance.savings) / months / 100) * 100);

  return (
    <form noValidate className="grid gap-3" onSubmit={(event) => { event.preventDefault(); submit(target); }}>
      <Field
        label={saving ? 'Change your goal (RM)' : 'Your new goal (RM)'} hint={`From ${formatMoney(min)} to ${formatMoney(max)}.`}
        value={text} error={error} inputMode="decimal" autoComplete="off" onChange={(event) => setText(event.target.value)}
      />
      {typed && fits && <p>To get there, save about <strong>{perMonth(6)}</strong> a month for 6 months, or <strong>{perMonth(12)}</strong> a month for 12.</p>}
      {problem && <Message tone="warn" live title="That didn't work">{problem}</Message>}
      <div><Button type="submit" busy={busy} disabled={!typed || !fits}>{saving ? 'Change goal' : 'Set goal'}</Button></div>
    </form>
  );
}

function Loans({ finance }) {
  return (
    <Card title="Loans">
      {finance.loans.length === 0 ? <p>You have no loans.</p> : (
        <div className="grid gap-3">
          <ul className="grid gap-3">
            {finance.loans.map((loan) => (
              <li key={loan.id} className="rounded-2xl border-2 border-line p-3">
                <p className="font-bold break-words">{loan.reason}</p>
                <p>Borrowed {formatMoney(loan.borrowed)}. Left to repay: <strong>{formatMoney(loan.owed)}</strong>.</p>
                <p className="text-ink-soft">Next repayment: {formatMoney(loan.nextRepayment)}</p>
              </li>
            ))}
          </ul>
          <p>Next month, <strong>{formatMoney(finance.nextRepayment)}</strong> is taken from your salary before you budget.</p>
        </div>
      )}
    </Card>
  );
}

function Investments({ gameId, finance, budgeting, onSold }) {
  const [asking, setAsking] = useState(null);
  const [sale, setSale] = useState(null);
  const { submit, busy, problem } = useSubmit(async () => {
    try {
      const result = await api.sellInvestment(gameId, asking.id);
      setSale(result);
      onSold(result.finance);
    } finally {
      setAsking(null);
    }
  });
  const active = finance.investments.filter(({ sold }) => !sold);
  const sold = finance.investments.filter((holding) => holding.sold);

  return (
    <Card title="Your investments">
      <div className="grid gap-4">
        {problem && <Message tone="warn" live title="That didn't work">{problem}</Message>}
        {sale?.goalReached && <Message tone="good" live title="Savings goal reached!">Your tiger is extra happy. Well done for saving steadily.</Message>}
        {sale && <ChangeList key={sale.changes[0]?.reason} changes={sale.changes.filter(({ target }) => target !== 'investments')} />}

        {active.length === 0 && <p>You have no investments right now.{budgeting && ' You can add one when you plan your budget.'}</p>}
        <ul className="grid gap-3 empty:hidden md:grid-cols-2">
          {active.map((holding) => (
            <Holding key={holding.id} holding={holding}>
              {holding.locked && <p className="font-bold text-ink-soft"><span aria-hidden="true">🔒 </span>Locked until month {holding.sellableFrom}</p>}
              {!holding.locked && !budgeting && <p className="text-ink-soft">Ready to sell when you plan your budget.</p>}
              {!holding.locked && budgeting && (
                <Button variant="secondary" onClick={() => setAsking(holding)} aria-label={`Sell ${holding.name} for ${formatMoney(holding.value)}`}>Sell</Button>
              )}
            </Holding>
          ))}
        </ul>

        {sold.length > 0 && (
          <details>
            <summary className="min-h-11 cursor-pointer content-center font-bold">Sold investments ({sold.length})</summary>
            <ul className="mt-2 grid gap-3 md:grid-cols-2">
              {sold.map((holding) => <Holding key={holding.id} holding={holding}><p className="text-ink-soft">Sold in month {holding.monthSold}</p></Holding>)}
            </ul>
          </details>
        )}
      </div>

      <ConfirmDialog
        open={asking !== null} title={asking ? `Sell your ${asking.name}?` : ''} confirmLabel="Sell" busy={busy}
        onConfirm={submit} onCancel={() => setAsking(null)}
      >
        {asking && <p>{formatMoney(asking.value)} will go into your Savings. This can't be undone.</p>}
      </ConfirmDialog>
    </Card>
  );
}

function Holding({ holding, children }) {
  const change = holding.value - holding.invested;
  const words = change === 0 ? 'No change' : `${change > 0 ? '▲' : '▼'} ${formatMoneyChange(change)}`;
  return (
    <li className="grid content-start gap-1 rounded-2xl border-2 border-line p-4">
      <p className="font-display text-lg font-bold">{holding.name}</p>
      <p className="font-display text-2xl font-bold">{formatMoney(holding.value)}</p>
      <p>You put in {formatMoney(holding.invested)} in month {holding.monthStarted}. <strong className={`whitespace-nowrap ${change < 0 ? 'text-bad' : 'text-good'}`}>{words}</strong></p>
      {children}
    </li>
  );
}

const percent = (basisPoints) => `${basisPoints > 0 ? '+' : basisPoints < 0 ? '−' : ''}${Math.abs(basisPoints) / 100}%`;

function Funds({ funds, lockMonths }) {
  return (
    <Card title="How the funds work">
      <p className="mb-4">Every month, each fund does one of these. Higher risk can grow more, but it can also lose more. Money you invest is locked for {lockMonths} months, so keep enough in Savings for surprises.</p>
      <ul className="grid gap-3 md:grid-cols-3">
        {funds.map(({ key, name, risk, outcomes }) => (
          <li key={key} className="rounded-2xl bg-sand/60 p-4">
            <h3 className="text-lg font-bold">{name}</h3>
            <p className="font-bold text-ink-soft">{risk} risk</p>
            <ul className="mt-2">
              {outcomes.map(({ chance, change }) => <li key={change}><strong className="tabular-nums">{percent(change)}</strong> · {chance} times in 100</li>)}
            </ul>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-ink-soft">These funds and numbers are made up for the game. They are not real investments.</p>
    </Card>
  );
}
