import { useCallback, useState } from 'react';
import { useParams } from 'react-router';
import { Button, Card, LoadError, Loading, MoneyCard } from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { formatMoneyChange } from '../../lib/format.js';
import { useLoad } from '../../lib/useLoad.js';

const TARGETS = { unallocated: 'Not budgeted yet', needs: 'Needs', wants: 'Wants', savings: 'Savings', investments: 'Investments', debt: 'Debt' };

export default function Transactions() {
  const { gameId } = useParams();
  const [month, setMonth] = useState(null); // null is the current month
  const { status, data, error, retry } = useLoad(useCallback(() => api.getTransactions(gameId, month), [gameId, month]));
  if (status === 'loading') return <Loading />;
  if (status === 'error') return <LoadError error={error} onRetry={retry} />;

  return (
    <div className="mx-auto grid w-full max-w-4xl gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-4xl font-extrabold">Income and spending</h1>
        <Button to={`/games/${gameId}`} variant="secondary">Back to your tiger</Button>
      </div>
      <label className="flex flex-wrap items-center gap-2 font-bold">
        Month
        <select value={data.month} onChange={(e) => setMonth(Number(e.target.value))} className="min-h-11 rounded-xl border-2 border-line bg-paper px-3">
          {data.months.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <MoneyCard label="Money in" amount={data.income} />
        <MoneyCard label="Money spent" amount={data.spending} />
      </div>
      <Card>
        {data.transactions.length === 0 ? <p>Nothing here yet.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <caption className="sr-only">Money changes in month {data.month}</caption>
              <thead><tr className="border-b-2 border-line">{['What happened', 'Where', 'Week', 'Change'].map((name) => <th key={name} scope="col" className="p-2">{name}</th>)}</tr></thead>
              <tbody>
                {data.transactions.map((row) => (
                  <tr key={row.id} className="border-b border-line">
                    <td className="p-2">{row.reason}</td>
                    <td className="p-2">{TARGETS[row.target] ?? row.target}</td>
                    <td className="p-2">{row.week ?? '–'}</td>
                    <td className="p-2 font-bold whitespace-nowrap tabular-nums">{formatMoneyChange(row.change)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
