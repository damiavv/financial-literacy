import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Button, Card, ChangeList, LoadError, Loading, Message, MoneyCard, StatBar } from '../../components/ui.jsx';
import Tiger from '../../components/tiger/Tiger.jsx';
import { api } from '../../lib/api.js';
import { formatMoney, formatPoints } from '../../lib/format.js';
import { PET_STATES } from '../../lib/petStates.js';
import { useLoad } from '../../lib/useLoad.js';
import { useSubmit } from '../../lib/useSubmit.js';

const STATS = ['hunger', 'cleanliness', 'happiness', 'health'];
const STAT_NAMES = { hunger: 'fullness', cleanliness: 'cleanliness', happiness: 'happiness' };
const BALANCE_NAMES = { needs: 'Needs', wants: 'Wants' };
const ICONS = { food: '🍚', soap: '🫧', toy: '🧶', accessory: '🎀' };
const PROBLEM_STATS = { sick: 'health', hungry: 'hunger', dirty: 'cleanliness' };
const REACTIONS = { hunger: 'eat', cleanliness: 'wash', happiness: 'cheer' };

function Item({ item, full, busy, onBuy }) {
  return (
    <Card as="li" className="flex flex-col gap-2">
      <h2 className="text-xl font-bold"><span aria-hidden="true">{ICONS[item.key]}</span> {item.name}</h2>
      <p>{item.description}</p>
      <p><strong>{formatMoney(item.price)}</strong> from {BALANCE_NAMES[item.paidFrom]} · <strong>{formatPoints(item.change)}</strong> {STAT_NAMES[item.stat]}</p>
      {full && <p className="text-sm font-bold text-warn">! Already full, so this won't add more.</p>}
      {item.unavailable && <p className="text-sm font-bold text-ink-soft">{item.unavailable}</p>}
      <Button className="mt-auto" busy={busy} disabled={Boolean(item.unavailable)} onClick={onBuy} aria-label={`Buy ${item.name}`}>Buy</Button>
    </Card>
  );
}

export default function Shop() {
  const { gameId } = useParams();
  const { status, data, error, retry } = useLoad(useCallback(() => api.getShop(gameId), [gameId]));
  const [bought, setBought] = useState(null); // the newest purchase: { changes, shop, count, reaction }
  const { submit, busy, problem } = useSubmit(async (item, week) => {
    const result = await api.buyItem(gameId, item.key, week);
    setBought((last) => ({ ...result, count: (last?.count ?? 0) + 1, reaction: REACTIONS[item.stat] }));
  });

  if (status === 'loading') return <Loading />;
  if (status === 'error') return <LoadError error={error} onRetry={retry} />;

  const shop = bought?.shop ?? data;
  const changeOf = (target) => bought?.changes.find((change) => change.target === target)?.change ?? 0;
  const lowStats = shop.problems.map((name) => PROBLEM_STATS[name]);
  const refresh = () => { setBought(null); retry(); };

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-4xl font-extrabold">Pet shop</h1>
          <p className="text-lg text-ink-soft">Month {shop.month}{shop.open && ` · Week ${shop.week} of 4`}</p>
        </div>
        <Button to={`/games/${gameId}`} variant="secondary">Back to your tiger</Button>
      </div>
      {!shop.open && <Message title="The shop is closed right now">It opens during the four weeks of care.</Message>}

      <div className="grid gap-5 lg:grid-cols-[1fr_1.6fr]">
        <div className="grid content-start gap-4">
          <Card>
            <Tiger state={shop.petState} reaction={bought?.reaction} reactionKey={bought?.count} className="mx-auto mb-2 w-36" />
            <p className="mb-4 text-center font-bold">{PET_STATES[shop.petState].label}</p>
            <div className="grid gap-3">
              {STATS.map((stat) => <StatBar key={stat} stat={stat} value={shop.stats[stat]} change={changeOf(stat)} low={lowStats.includes(stat)} />)}
            </div>
          </Card>
          <div className="grid grid-cols-2 gap-3">
            <MoneyCard label="Needs" amount={shop.money.needs} change={changeOf('needs')} />
            <MoneyCard label="Wants" amount={shop.money.wants} change={changeOf('wants')} />
          </div>
          <p><Link to={`/games/${gameId}/transactions`} className="font-bold underline">See income and spending</Link></p>
        </div>
        <div className="grid content-start gap-4">
          {problem && (
            <Message tone="warn" live title="That didn't work">
              <p>{problem}</p>
              <Button variant="secondary" className="mt-2" onClick={refresh}>Refresh the shop</Button>
            </Message>
          )}
          {bought && <ChangeList key={bought.count} changes={bought.changes} />}
          <ul className="grid gap-4 sm:grid-cols-2">
            {shop.items.map((item) => (
              <Item key={item.key} item={item} full={shop.stats[item.stat] >= 100} busy={busy} onBuy={() => submit(item, shop.week)} />
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
