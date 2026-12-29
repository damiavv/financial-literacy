/* Shared components for every Pawket screen. See them all at /style-guide. */
import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { formatMoney, formatMoneyChange, formatPoints } from '../lib/format.js';
import Tiger from './tiger/Tiger.jsx';

const BUTTON = {
  primary: 'bg-leaf text-paper border-leaf-dark hover:bg-leaf-dark',
  secondary: 'bg-paper text-ink border-line hover:bg-marigold-soft',
  accent: 'bg-marigold text-ink border-[#b97812] hover:bg-[#f8c065]',
};

/** A link when `to` is given, otherwise a button. `busy` disables it after a click. */
export function Button({ variant = 'primary', to, busy = false, className = '', children, ...props }) {
  const look = `inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border-2 border-b-[5px] px-5 py-2 text-center font-display text-lg font-semibold transition active:translate-y-0.5 active:border-b-2 disabled:cursor-not-allowed disabled:opacity-60 ${BUTTON[variant]} ${className}`;
  if (to) return <Link to={to} className={look} {...props}>{children}</Link>;
  return (
    <button type="button" {...props} className={look} disabled={busy || props.disabled} aria-busy={busy || undefined}>
      {busy ? 'One moment…' : children}
    </button>
  );
}

export function Card({ title, action, className = '', children, as: Tag = 'section' }) {
  return (
    <Tag className={`min-w-0 rounded-card border-2 border-line bg-paper p-4 shadow-card sm:p-6 ${className}`}>
      {title && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold sm:text-2xl">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </Tag>
  );
}

const clampPercent = (n) => Math.min(100, Math.max(0, n));

/** Progress towards something. `valueText` is what people read, e.g. "RM600 of RM2,000". */
export function ProgressBar({ label, percent, valueText, className = '', barClass = 'bg-leaf' }) {
  const width = clampPercent(percent);
  return (
    <div className={className}>
      <div className="mb-1 flex flex-wrap justify-between gap-x-3">
        <span className="font-bold">{label}</span>
        <span className="tabular-nums">{valueText}</span>
      </div>
      <div
        role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100}
        aria-valuenow={Math.round(width)} aria-valuetext={valueText}
        className="h-4 overflow-hidden rounded-full border-2 border-ink bg-sand"
      >
        <div className={`h-full rounded-full transition-[width] duration-700 ${barClass}`} style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

const STATS = {
  hunger: { label: 'Fullness', icon: '🍚' }, // called hunger in the game state
  cleanliness: { label: 'Cleanliness', icon: '🫧' },
  happiness: { label: 'Happiness', icon: '🎈' },
  health: { label: 'Health', icon: '❤️' },
};

/** `low` comes from the server's problem list. `change` shows the latest movement. */
export function StatBar({ stat, value, change = 0, low = false }) {
  const { label, icon } = STATS[stat];
  return (
    <ProgressBar
      label={<><span aria-hidden="true">{icon}</span> {label}</>}
      percent={value}
      barClass={low ? 'bg-[#d1483a]' : 'bg-leaf'}
      valueText={`${value}${change ? ` (${formatPoints(change)})` : ''}${low ? ' · Low' : ''}`}
    />
  );
}

/** One amount with its name. `amount` is in sen. */
export function MoneyCard({ label, amount, change = 0, note, className = '' }) {
  return (
    <div className={`min-w-0 rounded-2xl border-2 border-line bg-paper p-4 ${className}`}>
      <p className="font-bold text-ink-soft">{label}</p>
      <p className="font-display text-2xl font-bold break-words sm:text-3xl">{formatMoney(amount)}</p>
      {change !== 0 && <p className="text-sm font-bold">{formatMoneyChange(change)}</p>}
      {note && <p className="text-sm text-ink-soft">{note}</p>}
    </div>
  );
}

const MESSAGE = {
  good: { look: 'bg-good-soft text-good border-good', icon: '✓', name: 'Good news' },
  info: { look: 'bg-marigold-soft text-ink border-line', icon: 'i', name: 'Tip' },
  warn: { look: 'bg-warn-soft text-warn border-warn', icon: '!', name: 'Watch out' },
  bad: { look: 'bg-bad-soft text-bad border-bad', icon: '×', name: 'Problem' },
};

/** Set `live` for messages that appear after an action, so screen readers announce them. */
export function Message({ tone = 'info', title, live = false, children }) {
  const { look, icon, name } = MESSAGE[tone];
  return (
    <div role={live ? 'status' : undefined} className={`flex gap-3 rounded-2xl border-2 p-3 sm:p-4 ${look}`}>
      <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full border-2 border-current font-display font-bold">{icon}</span>
      <div className="min-w-0">
        <p className="font-bold">{title ?? name}</p>
        {children && <div>{children}</div>}
      </div>
    </div>
  );
}

const CHANGE_LABELS = { hunger: 'fullness', needs: 'Needs', wants: 'Wants', savings: 'Savings', unallocated: 'unallocated' };
const isPoints = (target) => target in STATS;

/** Shows the server's number changes: [{ target, change, reason }]. */
export function ChangeList({ changes }) {
  return (
    <ul role="status" className="grid gap-2">
      {changes.map(({ target, change, reason }, i) => (
        <li key={`${target}-${reason}`} className="rise-in flex flex-wrap items-baseline gap-x-3 rounded-xl bg-sand/60 px-3 py-2" style={{ animationDelay: `${i * 90}ms` }}>
          <span className="font-bold tabular-nums">
            <span aria-hidden="true">{change < 0 ? '▼' : '▲'} </span>
            {isPoints(target) ? formatPoints(change) : formatMoneyChange(change)} {CHANGE_LABELS[target] ?? target}
          </span>
          <span className="text-ink-soft">{reason}</span>
        </li>
      ))}
    </ul>
  );
}

/** Asks before something that cannot be undone. Uses the browser's own dialog for focus and Escape. */
export function ConfirmDialog({ open, title, children, confirmLabel, cancelLabel = 'Go back', busy, onConfirm, onCancel }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref} aria-labelledby="confirm-title" onCancel={(e) => { e.preventDefault(); onCancel(); }}
      className="m-auto w-[min(92vw,28rem)] rounded-card border-2 border-ink bg-paper p-6 text-ink backdrop:bg-ink/50"
    >
      <h2 id="confirm-title" className="text-2xl font-bold">{title}</h2>
      <div className="mt-2">{children}</div>
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        <Button variant="secondary" onClick={onCancel}>{cancelLabel}</Button>
        <Button onClick={onConfirm} busy={busy}>{confirmLabel}</Button>
      </div>
    </dialog>
  );
}

export function Loading({ text = 'Waking up your tiger…' }) {
  return (
    <div role="status" className="grid place-items-center gap-2 py-16 text-center">
      <Tiger decorative className="w-32" />
      <p className="font-display text-xl font-semibold">{text}</p>
      <p className="text-ink-soft">The first visit can take up to a minute.</p>
    </div>
  );
}

/** A friendly failure, with the right way out for each kind. */
export function LoadError({ error, onRetry }) {
  const missing = error?.status === 403 || error?.status === 404;
  return (
    <div className="mx-auto grid max-w-lg gap-4 py-12">
      <Message tone={error?.status === 409 ? 'info' : 'warn'} live title={error?.status === 409 ? 'Not yet' : "That didn't load"}>
        {error?.message}
      </Message>
      <div className="flex flex-wrap gap-3">
        {error?.status === 401 && <Button to="/login">Log in</Button>}
        {!missing && error?.status !== 401 && <Button onClick={onRetry}>Try again</Button>}
        <Button to="/" variant="secondary">Main menu</Button>
      </div>
    </div>
  );
}
