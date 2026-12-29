import {
  Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { formatMoney, formatMoneyShort } from '../lib/format.js';
import ChartCard from './ChartCard.jsx';

/* One colour per thing, the same in every chart. Checked for colour-blind separation
   and contrast on the paper background; re-check before changing the order or a value. */
const COLOR = {
  needs: '#1c8a4a', savings: '#2563c9', wants: '#d9730d', investments: '#d4559f',
  debt: '#b3261e', health: '#12936f', happiness: '#8a3fc0',
};
const SURFACE = '#fffaf0';
const AXIS = { tick: { fill: '#6b5644', fontSize: 13 }, tickLine: false, axisLine: { stroke: '#dcc89f' } };
const MARGIN = { top: 8, right: 12, bottom: 4, left: 0 };

function ChartTooltip({ active, payload, label, format }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border-2 border-line bg-paper px-3 py-2 text-sm text-ink shadow-card">
      <p className="font-bold">Month {label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="flex items-center gap-2">
          <span className="h-3 w-1 rounded" style={{ background: p.color }} />
          <strong className="tabular-nums">{format(p.value)}</strong> {p.name}
        </p>
      ))}
    </div>
  );
}

function Lines({ records, series, format, axisFormat, domain, title }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={records} margin={MARGIN} title={title}>
        <CartesianGrid vertical={false} stroke="#f0e0bf" />
        <XAxis dataKey="month" {...AXIS} minTickGap={12} />
        <YAxis {...AXIS} axisLine={false} width={68} tickFormatter={axisFormat ?? format} domain={domain} />
        <Tooltip content={<ChartTooltip format={format} />} cursor={{ stroke: '#6b5644' }} />
        {series.map((s) => (
          <Line
            key={s.key} dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2.5} type="linear"
            dot={records.length === 1 ? { r: 5, fill: s.color } : false}
            activeDot={{ r: 5, stroke: SURFACE, strokeWidth: 2 }} animationDuration={600}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

const WORTH = [
  { key: 'savingsBalance', label: 'Savings', color: COLOR.savings },
  { key: 'investmentsValue', label: 'Investments', color: COLOR.investments },
  { key: 'debtOwed', label: 'Debt', color: COLOR.debt },
];

export function WorthChart({ records, className }) {
  const title = 'What you have and owe';
  return (
    <ChartCard title={title} summary="Your balances at the end of each month." records={records} series={WORTH} format={formatMoney} className={className}>
      <Lines title={title} records={records} series={WORTH} format={formatMoney} axisFormat={formatMoneyShort} />
    </ChartCard>
  );
}

const SPLIT = [
  { key: 'spentNeeds', label: 'Needs', color: COLOR.needs },
  { key: 'addedToSavings', label: 'Savings', color: COLOR.savings },
  { key: 'spentWants', label: 'Wants', color: COLOR.wants },
  { key: 'invested', label: 'Investments', color: COLOR.investments },
];

export function SplitChart({ records, className }) {
  return (
    <ChartCard title="Where your money went" summary="What you spent, saved and invested each month." records={records} series={SPLIT} format={formatMoney} className={className}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={records} margin={MARGIN} title="Where your money went">
          <CartesianGrid vertical={false} stroke="#f0e0bf" />
          <XAxis dataKey="month" {...AXIS} minTickGap={12} />
          <YAxis {...AXIS} axisLine={false} width={68} tickFormatter={formatMoneyShort} />
          <Tooltip content={<ChartTooltip format={formatMoney} />} cursor={{ fill: '#f0e0bf', opacity: 0.5 }} />
          {SPLIT.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.label} stackId="split" fill={s.color} stroke={SURFACE} strokeWidth={1.5} maxBarSize={24} animationDuration={600} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

const PET = [
  { key: 'health', label: 'Health', color: COLOR.health },
  { key: 'happiness', label: 'Happiness', color: COLOR.happiness },
];
const points = (n) => String(n);

export function PetChart({ records, className }) {
  const title = 'How your tiger felt';
  return (
    <ChartCard title={title} summary="Health and happiness at the end of each month, out of 100." records={records} series={PET} format={points} className={className}>
      <Lines title={title} records={records} series={PET} format={points} domain={[0, 100]} />
    </ChartCard>
  );
}
