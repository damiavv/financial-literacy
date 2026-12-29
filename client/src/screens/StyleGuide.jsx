import { useState } from 'react';
import {
  Button, Card, ChangeList, ConfirmDialog, Message, MoneyCard, ProgressBar, StatBar,
} from '../components/ui.jsx';
import Tiger from '../components/tiger/Tiger.jsx';
import { PET_STATES } from '../lib/petStates.js';

/** For teammates: every shared component, working. */
export default function StyleGuide() {
  const [state, setState] = useState('healthy');
  const [reaction, setReaction] = useState({ type: undefined, key: 0 });
  const [open, setOpen] = useState(false);
  const [full, setFull] = useState(30);
  const play = (type) => setReaction((r) => ({ type, key: r.key + 1 }));

  return (
    <div className="grid gap-5">
      <h1 className="text-4xl font-extrabold">Style guide</h1>
      <Card title="Tiger">
        <div className="grid items-center gap-5 md:grid-cols-[16rem_1fr]">
          <Tiger state={state} reaction={reaction.type} reactionKey={reaction.key} className="mx-auto w-56" />
          <div className="grid gap-4">
            <div>
              <p className="mb-2 font-bold">State</p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(PET_STATES).map(([key, info]) => (
                  <Button key={key} variant={state === key ? 'primary' : 'secondary'} aria-pressed={state === key} onClick={() => { setState(key); play(undefined); }}>{info.label}</Button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 font-bold">Reaction, played once</p>
              <div className="flex flex-wrap gap-2">
                {['eat', 'wash', 'cheer'].map((type) => <Button key={type} variant="accent" onClick={() => play(type)}>{type}</Button>)}
              </div>
            </div>
          </div>
        </div>
      </Card>
      <div className="grid gap-5 md:grid-cols-2">
        <Card title="Stat bars">
          <div className="grid gap-3">
            <StatBar stat="hunger" value={full} low={full < 40} change={full > 30 ? 10 : 0} />
            <StatBar stat="cleanliness" value={70} />
            <StatBar stat="happiness" value={60} change={-5} />
            <StatBar stat="health" value={80} />
          </div>
          <Button className="mt-4" variant="secondary" onClick={() => setFull((n) => (n >= 90 ? 30 : n + 10))}>Feed</Button>
        </Card>
        <Card title="Changes, with reasons">
          <ChangeList changes={[
            { target: 'savings', change: -8000, reason: 'Paid the vet from savings' },
            { target: 'hunger', change: 10, reason: 'You bought food' },
            { target: 'happiness', change: -5, reason: 'Your tiger is too hungry to play' },
          ]} />
        </Card>
        <Card title="Money and progress">
          <div className="mb-4 grid grid-cols-2 gap-3">
            <MoneyCard label="Needs" amount={40000} change={-10000} />
            <MoneyCard label="Savings" amount={60050} />
          </div>
          <ProgressBar label="Savings goal" percent={30} valueText="RM600 of RM2,000" />
        </Card>
        <Card title="Buttons and dialog">
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => setOpen(true)}>Finish care</Button>
            <Button variant="accent">Open shop</Button>
            <Button variant="secondary">Next week</Button>
            <Button busy>Saving</Button>
          </div>
          <ConfirmDialog open={open} title="Finish care?" confirmLabel="Finish care" onCancel={() => setOpen(false)} onConfirm={() => setOpen(false)}>
            <p>Your tiger is still hungry. Finish care anyway?</p>
          </ConfirmDialog>
        </Card>
      </div>
      <Card title="Messages">
        <div className="grid gap-3 md:grid-cols-2">
          <Message tone="good" title="Savings goal reached!">+20 happiness</Message>
          <Message>An emergency fund makes surprises easier to handle.</Message>
          <Message tone="warn" title="Hungry">Buy food to help.</Message>
          <Message tone="bad" title="Not enough in Needs">Food costs more than you have left.</Message>
        </div>
      </Card>
    </div>
  );
}
