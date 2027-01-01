import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Button, Card, ChangeList, LoadError, Loading, Message, ProgressBar } from '../../components/ui.jsx';
import Field from '../../components/Field.jsx';
import { api } from '../../lib/api.js';
import { formatMoney, formatMoneyChange } from '../../lib/format.js';
import { parseMoney } from '../../lib/parseMoney.js';
import { useLoad } from '../../lib/useLoad.js';
import { useSubmit } from '../../lib/useSubmit.js';

const PARTS = [
  { key: 'needs', label: 'Needs', hint: 'Food and soap' },
  { key: 'wants', label: 'Wants', hint: 'Toys and accessories' },
  { key: 'savings', label: 'Savings', hint: 'For emergencies and your goal' },
];

function LeftToBudget({ total, left }) {
  let words = 'All planned. Nice work!';
  if (left > 0) words = `${formatMoney(left)} left`;
  if (left < 0) words = `${formatMoney(-left)} too much`;
  return (
    <div className="sticky top-2 z-[1] rounded-2xl border-2 border-line bg-paper p-4 shadow-card">
      <ProgressBar label="Budgeted" percent={total ? ((total - left) / total) * 100 : 0} valueText={words} barClass={left < 0 ? 'bg-bad' : 'bg-leaf'} />
      <p role="status" className="sr-only">{words}</p>
    </div>
  );
}

function BudgetForm({ gameId, budget, onDone }) {
  const [text, setText] = useState({ needs: '', wants: '', savings: '', invest: '' });
  const [fund, setFund] = useState('');
  const { submit, busy, problem } = useSubmit(async (split) => {
    onDone(await api.confirmBudget(gameId, split));
  });

  const amounts = Object.fromEntries(Object.entries(text).map(([key, value]) => [key, parseMoney(value)]));
  const errorFor = (key) => (amounts[key] === null ? 'Enter an amount such as 250 or 12.50.' : null);
  // Shown while typing only. The server works out the real result.
  const left = budget.unallocated - Object.values(amounts).reduce((sum, amount) => sum + (amount ?? 0), 0);
  const valid = Object.values(amounts).every((amount) => amount !== null);
  const needsFund = amounts.invest > 0 && !fund;

  function handleSubmit(event) {
    event.preventDefault();
    const { invest, ...split } = amounts;
    submit({ ...split, investment: invest > 0 ? { option: fund, amount: invest } : null });
  }

  const input = (key) => ({
    value: text[key], error: errorFor(key), inputMode: 'decimal', autoComplete: 'off', placeholder: '0',
    onChange: (event) => setText({ ...text, [key]: event.target.value }),
  });

  return (
    <form onSubmit={handleSubmit} className="grid gap-5" noValidate>
      <LeftToBudget total={budget.unallocated} left={left} />
      <Card title="Split your money">
        <div className="grid gap-4 sm:grid-cols-3">
          {PARTS.map(({ key, label, hint }) => (
            <Field key={key} label={`${label} (RM)`} hint={`${hint}. You have ${formatMoney(budget.money[key])}.`} {...input(key)} />
          ))}
        </div>
      </Card>
      {budget.funds.length > 0 && <Card title="Invest (optional)">
        <p className="mb-4">Funds can go up or down, and your money is locked away for a while. Only invest what you can manage without.</p>
        <div className="grid items-start gap-4 sm:grid-cols-[1fr_2fr]">
          <Field label="Investments (RM)" hint={`At least ${formatMoney(budget.minInvestment)}.`} {...input('invest')} />
          <fieldset>
            <legend className="mb-1 font-bold">Fund</legend>
            <div className="flex flex-wrap gap-2">
              {budget.funds.map(({ key, name, risk }) => (
                <label key={key} className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border-2 border-line bg-paper px-3 has-checked:border-leaf has-checked:bg-leaf-soft">
                  <input type="radio" name="fund" value={key} checked={fund === key} onChange={() => setFund(key)} className="size-4 accent-leaf" />
                  <span><strong>{name}</strong> · {risk} risk</span>
                </label>
              ))}
            </div>
            {needsFund && <p className="mt-1 text-sm font-bold text-bad">! Choose a fund for your investment.</p>}
          </fieldset>
        </div>
      </Card>}
      {problem && <Message tone="warn" live title="Not quite yet">{problem}</Message>}
      <div><Button type="submit" busy={busy} disabled={!valid || left !== 0 || needsFund}>Confirm budget</Button></div>
    </form>
  );
}

function BudgetDone({ gameId, result }) {
  return (
    <div className="rise-in mx-auto grid w-full max-w-2xl gap-5">
      <h1 className="text-4xl font-extrabold">Your budget is set</h1>
      <p className="text-lg">Week {result.week} of care starts now. Your tiger is waiting!</p>
      {result.goalReached && <Message tone="good" live title="Savings goal reached!">Your tiger is extra happy. Well done for saving steadily.</Message>}
      <Card title="Where your money went"><ChangeList changes={result.changes} /></Card>
      <div className="flex flex-wrap gap-3">
        <Button to={`/games/${gameId}`}>Back to your tiger</Button>
        <Button to={`/games/${gameId}/shop`} variant="accent">Open shop</Button>
      </div>
    </div>
  );
}

export default function Budget() {
  const { gameId } = useParams();
  const [done, setDone] = useState(null);
  const { status, data, error, retry } = useLoad(useCallback(() => api.getBudget(gameId), [gameId]));
  if (status === 'loading') return <Loading />;
  if (status === 'error') return <LoadError error={error} onRetry={retry} />;

  if (done) return <BudgetDone gameId={gameId} result={done} />;

  return (
    <div className="mx-auto grid w-full max-w-4xl gap-5">
      <div>
        <h1 className="text-4xl font-extrabold">Plan your budget</h1>
        <p className="text-lg text-ink-soft">Month {data.month}</p>
      </div>
      <Card title={`${formatMoney(data.unallocated)} to plan`}>
        <ul className="grid gap-1">
          {data.sources.map(({ change, reason }, i) => (
            <li key={i} className="flex flex-wrap justify-between gap-x-3"><span>{reason}</span><strong>{formatMoneyChange(change)}</strong></li>
          ))}
        </ul>
        <p className="mt-3"><Link to={`/games/${gameId}/transactions`} className="font-bold underline">See income and spending</Link></p>
      </Card>
      <BudgetForm gameId={gameId} budget={data} onDone={setDone} />
    </div>
  );
}
