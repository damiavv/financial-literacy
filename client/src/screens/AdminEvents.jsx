import { useCallback, useState } from 'react';
import { useLocation } from 'react-router';
import { Button, Card, ConfirmDialog, LoadError, Loading, Message } from '../components/ui.jsx';
import { adminApi } from '../lib/adminApi.js';
import { useLoad } from '../lib/useLoad.js';

export const CATEGORY_NAMES = {
  pet_emergency: 'Pet emergency',
  player_expense: 'Player expense',
  temptation: 'Temptation',
  bonus: 'Bonus',
};

const Tag = ({ tone, children }) => (
  <span className={`inline-flex items-center rounded-full border-2 px-2 text-sm font-bold ${tone}`}>{children}</span>
);

/** Admin: every life event, with switch on/off, edit and delete. Only admins can load it. */
export default function AdminEvents() {
  const location = useLocation();
  const load = useCallback(() => adminApi.listEvents(), []);
  const { status, data, error, retry } = useLoad(load);
  const [notice, setNotice] = useState(location.state?.notice ? { tone: 'good', text: location.state.notice } : null);
  const [busyId, setBusyId] = useState(null);
  const [deleting, setDeleting] = useState(null);

  if (status === 'loading') return <Loading text="Loading the life events…" />;
  if (status === 'error') return <LoadError error={error} onRetry={retry} />;

  async function run(id, action, success) {
    setBusyId(id);
    setNotice(null);
    try {
      const result = await action();
      setNotice({ tone: 'good', text: success(result) });
      retry();
    } catch (failure) {
      setNotice({ tone: 'bad', text: failure.message });
    } finally {
      setBusyId(null);
      setDeleting(null);
    }
  }

  const toggle = (event) =>
    run(event.id, () => adminApi.setActive(event.id, !event.isActive), () =>
      `"${event.title}" is now switched ${event.isActive ? 'off' : 'on'}.`);

  const remove = (event) =>
    run(event.id, () => adminApi.deleteEvent(event.id), (result) =>
      result.deleted
        ? `"${event.title}" was deleted.`
        : `"${event.title}" has been used in a game, so it was switched off instead of deleted.`);

  const activeCount = data.events.filter((event) => event.isActive).length;

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold sm:text-4xl">Life events</h1>
          <p className="text-ink-soft">{data.events.length} events, {activeCount} switched on. Only switched-on events can be picked in a game.</p>
        </div>
        <Button to="/admin/events/new">Add an event</Button>
      </div>

      {notice && <Message tone={notice.tone} live title={notice.tone === 'good' ? 'Done' : "That didn't work"}>{notice.text}</Message>}

      {data.events.length === 0 ? (
        <Message title="No events yet">Add the first life event to get started.</Message>
      ) : (
        <ul className="grid gap-3">
          {data.events.map((event) => (
            <li key={event.id}>
              <Card as="article" className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
                <div className="min-w-0">
                  <h2 className="text-xl font-bold break-words">{event.title}</h2>
                  <p className="text-ink-soft break-words">{event.description}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Tag tone="border-line bg-sand">{CATEGORY_NAMES[event.category] ?? event.category}</Tag>
                    {event.isActive
                      ? <Tag tone="border-good bg-good-soft text-good">✓ Switched on</Tag>
                      : <Tag tone="border-warn bg-warn-soft text-warn">– Switched off</Tag>}
                    {event.used && <Tag tone="border-line bg-paper">Used in a game</Tag>}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" to={`/admin/events/${event.id}`} aria-label={`Edit "${event.title}"`}>Edit</Button>
                  <Button variant="secondary" busy={busyId === event.id} onClick={() => toggle(event)} aria-label={`Switch ${event.isActive ? 'off' : 'on'} "${event.title}"`}>
                    {event.isActive ? 'Switch off' : 'Switch on'}
                  </Button>
                  <Button variant="secondary" onClick={() => setDeleting(event)} aria-label={`Delete "${event.title}"`}>Delete</Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this event?"
        confirmLabel="Delete"
        busy={deleting !== null && busyId === deleting.id}
        onConfirm={() => remove(deleting)}
        onCancel={() => setDeleting(null)}
      >
        <p><strong>{deleting?.title}</strong></p>
        <p className="mt-2">If it has been used in a game, it will be switched off instead, so past games keep their history.</p>
      </ConfirmDialog>
    </div>
  );
}
