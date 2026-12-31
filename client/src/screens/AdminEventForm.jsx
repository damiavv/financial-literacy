import { useCallback, useId, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Button, Card, LoadError, Loading, Message } from '../components/ui.jsx';
import { adminApi, toSaved } from '../lib/adminApi.js';
import { useLoad } from '../lib/useLoad.js';
import { CATEGORY_NAMES } from './AdminEvents.jsx';

// The same limits as server/src/config/events.js. The server's check is the one that counts.
const MAX = { title: 60, description: 300, label: 60, resultText: 200, lesson: 200, reason: 120, effects: 6 };

const MONEY = { unallocated: 'Unallocated (bonus)', needs: 'Needs', wants: 'Wants', savings: 'Savings' };
const STATS = { hunger: 'Fullness', cleanliness: 'Cleanliness', happiness: 'Happiness', health: 'Health' };
const KINDS = { money: 'Money change', stat: 'Pet stat change', loan: 'Loan' };

const field = 'w-full rounded-xl border-2 border-line bg-paper px-3 py-2 aria-invalid:border-bad';

// ---- Converting between the server's effects and the form's rows ----

function toRow(effect) {
  if (effect.action === 'take_loan') return { kind: 'loan', target: '', amount: String(effect.amount_sen / 100), reason: effect.reason };
  if (effect.target in MONEY) return { kind: 'money', target: effect.target, amount: String(effect.change / 100), reason: effect.reason };
  return { kind: 'stat', target: effect.target, amount: String(effect.change), reason: effect.reason };
}

const blankRow = () => ({ kind: 'money', target: 'savings', amount: '', reason: '' });
const blankChoice = (position) => ({ position, label: '', resultText: '', lesson: '', rows: [] });
const blankEvent = () => ({
  title: '', description: '', category: 'pet_emergency', isActive: true,
  choices: [1, 2, 3].map(blankChoice),
});

function toForm(event) {
  const { choices, ...rest } = toSaved(event);
  return { ...rest, choices: choices.map(({ effects, ...choice }) => ({ ...choice, rows: effects.map(toRow) })) };
}

// Turns the form into what the server saves. Returns { event } or { problems }.
export function fromForm(form) {
  const problems = [];
  const choices = form.choices.map((choice, c) => {
    const effects = choice.rows.map((row, r) => {
      const where = `choices[${c}].effects`;
      const number = Number(row.amount);
      if (row.amount.trim() === '' || !Number.isFinite(number)) {
        problems.push({ field: where, message: `Effect ${r + 1}: enter a number.` });
        return null;
      }
      if (row.kind === 'loan') return { action: 'take_loan', amount_sen: Math.round(number * 100), reason: row.reason };
      if (row.kind === 'money') return { target: row.target, change: Math.round(number * 100), reason: row.reason };
      if (!Number.isInteger(number)) problems.push({ field: where, message: `Effect ${r + 1}: stat changes are whole numbers.` });
      return { target: row.target, change: number, reason: row.reason };
    });
    const { rows, ...rest } = choice;
    return { ...rest, effects };
  });
  if (problems.length) return { problems };
  return { event: { ...form, choices } };
}

// "choices[1].effects" → "Choice 2, effects"
function where(fieldName) {
  const match = /^choices\[(\d)\]\.?(\w*)/.exec(fieldName);
  if (!match) return { title: 'Title', description: 'Description', category: 'Kind', isActive: 'Switched on' }[fieldName] ?? 'Event';
  const part = { label: 'label', resultText: 'result text', lesson: 'lesson', effects: 'effects' }[match[2]];
  return part ? `Choice ${Number(match[1]) + 1}, ${part}` : 'Choices';
}

// ---- The screen ----

/** Admin: add a new life event, or edit one (`/admin/events/:eventId`). */
export default function AdminEventForm() {
  const { eventId } = useParams();
  const load = useCallback(async () => (eventId ? toForm(await adminApi.getEvent(eventId)) : blankEvent()), [eventId]);
  const { status, data, error, retry } = useLoad(load);

  if (status === 'loading') return <Loading text="Loading the event…" />;
  if (status === 'error') return <LoadError error={error} onRetry={retry} />;
  return <EventForm key={eventId ?? 'new'} eventId={eventId} initial={data} />;
}

function EventForm({ eventId, initial }) {
  const navigate = useNavigate();
  const [form, setForm] = useState(initial);
  const [problems, setProblems] = useState([]);
  const [failure, setFailure] = useState(null);
  const [busy, setBusy] = useState(false);
  const problemBox = useRef(null);
  const id = useId();

  const set = (changes) => setForm((current) => ({ ...current, ...changes }));
  const setChoice = (c, changes) =>
    setForm((current) => ({ ...current, choices: current.choices.map((choice, i) => (i === c ? { ...choice, ...changes } : choice)) }));
  const hasProblem = (name) => problems.some((problem) => problem.field === name);

  function showProblems(list) {
    setProblems(list);
    requestAnimationFrame(() => problemBox.current?.focus());
  }

  async function save(e) {
    e.preventDefault();
    setFailure(null);
    const { event, problems: local } = fromForm(form);
    if (local) return showProblems(local);

    setBusy(true);
    try {
      const saved = eventId ? await adminApi.updateEvent(eventId, event) : await adminApi.createEvent(event);
      navigate('/admin/events', { state: { notice: `"${saved.title}" was saved.` } });
    } catch (err) {
      if (err.problems?.length) showProblems(err.problems);
      else setFailure(err.message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} noValidate className="grid gap-5" aria-labelledby={`${id}-heading`}>
      <div>
        <h1 id={`${id}-heading`} className="text-3xl font-extrabold sm:text-4xl">{eventId ? 'Edit life event' : 'Add a life event'}</h1>
        <p className="text-ink-soft">Every event needs three choices, and at least one must be free: no money taken and no loan.</p>
      </div>

      {problems.length > 0 && (
        <div ref={problemBox} tabIndex={-1} className="outline-none">
          <Message tone="bad" live title={`Please fix ${problems.length === 1 ? 'this' : `these ${problems.length} things`}`}>
            <ul className="list-disc pl-5">
              {problems.map((problem, i) => <li key={i}><strong>{where(problem.field)}:</strong> {problem.message}</li>)}
            </ul>
          </Message>
        </div>
      )}
      {failure && <Message tone="bad" live title="That didn't save">{failure}</Message>}

      <Card title="The event">
        <div className="grid gap-4">
          <Text label="Title" value={form.title} max={MAX.title} invalid={hasProblem('title')} onChange={(title) => set({ title })} />
          <Text label="Description" multiline value={form.description} max={MAX.description} invalid={hasProblem('description')} onChange={(description) => set({ description })} />
          <Labelled label="Kind">
            {(inputId) => (
              <select id={inputId} className={field} value={form.category} onChange={(e) => set({ category: e.target.value })}>
                {Object.entries(CATEGORY_NAMES).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
              </select>
            )}
          </Labelled>
          <label className="flex min-h-11 items-center gap-3 font-bold">
            <input type="checkbox" className="size-5 accent-leaf" checked={form.isActive} onChange={(e) => set({ isActive: e.target.checked })} />
            Switched on (can be picked in a game)
          </label>
        </div>
      </Card>

      {form.choices.map((choice, c) => (
        <Card key={choice.position} as="fieldset" className="grid gap-4">
          <legend className="sr-only">Choice {c + 1}</legend>
          <h2 aria-hidden="true" className="text-xl font-bold sm:text-2xl">Choice {c + 1}</h2>
          <Text label="Button label" value={choice.label} max={MAX.label} invalid={hasProblem(`choices[${c}].label`)} onChange={(label) => setChoice(c, { label })} />
          <Text label="Result text (what happened)" multiline value={choice.resultText} max={MAX.resultText} invalid={hasProblem(`choices[${c}].resultText`)} onChange={(resultText) => setChoice(c, { resultText })} />
          <Text label="Lesson (1-2 supportive sentences)" multiline value={choice.lesson} max={MAX.lesson} invalid={hasProblem(`choices[${c}].lesson`)} onChange={(lesson) => setChoice(c, { lesson })} />
          <Effects
            choiceNumber={c + 1}
            rows={choice.rows}
            invalid={hasProblem(`choices[${c}].effects`)}
            onChange={(rows) => setChoice(c, { rows })}
          />
        </Card>
      ))}

      <div className="flex flex-wrap gap-3">
        <Button type="submit" busy={busy}>Save event</Button>
        <Button to="/admin/events" variant="secondary">Cancel</Button>
      </div>
    </form>
  );
}

function Text({ label, value, max, multiline = false, invalid, onChange }) {
  const id = useId();
  const Tag = multiline ? 'textarea' : 'input';
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="font-bold">{label}</label>
      <Tag
        id={id} className={field} value={value} maxLength={max} rows={multiline ? 2 : undefined}
        aria-invalid={invalid || undefined} aria-describedby={`${id}-count`} onChange={(e) => onChange(e.target.value)}
      />
      <span id={`${id}-count`} className="text-sm text-ink-soft">{value.length} of {max} characters</span>
    </div>
  );
}

// A label above its control, linked by id, so the label is all a screen reader names it.
function Labelled({ label, small = false, children }) {
  const id = useId();
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className={`font-bold ${small ? 'text-sm' : ''}`}>{label}</label>
      {children(id)}
    </div>
  );
}

function Effects({ choiceNumber, rows, invalid, onChange }) {
  const update = (r, changes) => onChange(rows.map((row, i) => (i === r ? { ...row, ...changes } : row)));
  const changeKind = (r, kind) =>
    update(r, { kind, target: kind === 'money' ? 'savings' : kind === 'stat' ? 'health' : '' });
  const move = (r) => onChange(rows.map((row, i) => (i === r - 1 ? rows[r] : i === r ? rows[r - 1] : row)));

  return (
    <div className={`grid gap-3 rounded-2xl border-2 p-3 ${invalid ? 'border-bad' : 'border-line'}`}>
      <div>
        <h3 className="font-bold">What this choice does</h3>
        <p className="text-sm text-ink-soft">
          Money is in RM: use a minus for money going out, for example −80. A loan puts its money into Needs,
          so list the loan first, then a Needs cost of the same amount. No effects means nothing changes.
        </p>
      </div>
      {rows.map((row, r) => (
        <fieldset key={r} className="grid gap-2 rounded-xl bg-sand/60 p-3 sm:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,2fr)]">
          <legend className="sr-only">Choice {choiceNumber}, effect {r + 1}</legend>
          <Labelled small label="Type">
            {(inputId) => (
              <select id={inputId} className={field} value={row.kind} onChange={(e) => changeKind(r, e.target.value)}>
                {Object.entries(KINDS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
              </select>
            )}
          </Labelled>
          <Labelled small label="Changes">
            {(inputId) => (
              <select id={inputId} className={field} value={row.target} disabled={row.kind === 'loan'} onChange={(e) => update(r, { target: e.target.value })}>
                {row.kind === 'loan' && <option value="">Debt and Needs</option>}
                {Object.entries(row.kind === 'stat' ? STATS : row.kind === 'money' ? MONEY : {}).map(([value, name]) => (
                  <option key={value} value={value}>{name}</option>
                ))}
              </select>
            )}
          </Labelled>
          <Labelled small label={row.kind === 'stat' ? 'Points' : 'Amount (RM)'}>
            {(inputId) => <input id={inputId} className={field} inputMode="decimal" value={row.amount} onChange={(e) => update(r, { amount: e.target.value })} />}
          </Labelled>
          <Labelled small label="Reason the player sees">
            {(inputId) => <input id={inputId} className={field} value={row.reason} maxLength={MAX.reason} onChange={(e) => update(r, { reason: e.target.value })} />}
          </Labelled>
          <div className="flex flex-wrap gap-2 sm:col-span-4">
            {r > 0 && <Button variant="secondary" className="min-h-10 px-3 text-base" onClick={() => move(r)}>Move up</Button>}
            <Button variant="secondary" className="min-h-10 px-3 text-base" onClick={() => onChange(rows.filter((_, i) => i !== r))}>
              Remove effect {r + 1}
            </Button>
          </div>
        </fieldset>
      ))}
      {rows.length < MAX.effects && (
        <div><Button variant="secondary" onClick={() => onChange([...rows, blankRow()])}>Add an effect</Button></div>
      )}
    </div>
  );
}
