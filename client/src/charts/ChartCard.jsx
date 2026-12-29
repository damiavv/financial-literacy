import { useId, useState } from 'react';
import { Card } from '../components/ui.jsx';

/**
 * Frames a chart with its legend, and offers the same figures as a table.
 * series: [{ key, label, color }]
 */
export default function ChartCard({ title, summary, records, series, format, children, className = '' }) {
  const [asTable, setAsTable] = useState(false);
  const id = useId();
  return (
    <Card
      title={title}
      className={className}
      action={(
        <button type="button" aria-expanded={asTable} aria-controls={id} onClick={() => setAsTable((on) => !on)} className="min-h-11 rounded-xl border-2 border-line px-3 font-bold hover:bg-sand">
          {asTable ? 'Show chart' : 'Show table'}
        </button>
      )}
    >
      <p className="mb-3 text-ink-soft">{summary}</p>
      <div id={id}>
        {asTable ? (
          <div className="max-h-80 overflow-auto" tabIndex={0} role="region" aria-label={`${title}, table`}>
            <table className="w-full text-right tabular-nums">
              <thead className="sticky top-0 bg-paper">
                <tr className="border-b-2 border-line">
                  <th scope="col" className="py-2 pr-3 text-left">Month</th>
                  {series.map((s) => <th key={s.key} scope="col" className="px-2 py-2">{s.label}</th>)}
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r.month} className="border-b border-sand">
                    <th scope="row" className="py-1.5 pr-3 text-left">{r.month}</th>
                    {series.map((s) => <td key={s.key} className="px-2 py-1.5">{format(r[s.key])}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <>
            <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1">
              {series.map((s) => (
                <li key={s.key} className="flex items-center gap-2 text-sm font-bold">
                  <span aria-hidden="true" className="size-3 rounded-sm" style={{ background: s.color }} />{s.label}
                </li>
              ))}
            </ul>
            <div className="h-64 sm:h-72">{children}</div>
          </>
        )}
      </div>
    </Card>
  );
}
