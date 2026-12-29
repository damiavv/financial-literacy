import { Button, Card, Message } from '../components/ui.jsx';
import Tiger from '../components/tiger/Tiger.jsx';
import { PET_STATES } from '../lib/petStates.js';

const STEPS = [
  ['Get your salary', 'Your monthly salary arrives. If you have a loan, the repayment comes out first.'],
  ['Plan your budget', 'Split all of it between Needs, Wants and Savings. You can invest some too.'],
  ['Care for your tiger', 'You have four weeks. Buy food, soap and treats, because its stats drop a little every week.'],
  ['Face a surprise', 'One life event happens. Pick one of three choices. At least one is always free.'],
  ['See what changed', 'Find out how your choices moved your money and your tiger, and why.'],
];

const HABITS = [
  ['Pay for needs', 'Your tiger stays fed and clean.'],
  ['Skip needs to save more', 'Your tiger gets hungry and dirty.'],
  ['Spend a little on wants', 'Your tiger is happy.'],
  ['Overspend on wants', "It's happy for a while, then you can't afford needs."],
  ['Keep emergency savings', 'You can handle a surprise bill without borrowing.'],
  ['Invest spare money', 'It may grow or shrink, and it is locked away for a while.'],
];

export default function Instructions() {
  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-4xl font-extrabold">How to play</h1>
        <p className="mt-2 max-w-prose text-lg">Each round is one month. Balance your money and your tiger does well.</p>
      </div>

      <Card title="One month, five steps">
        <ol className="grid gap-4 md:grid-cols-5">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="flex gap-3 md:block">
              <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-leaf font-display text-xl font-bold text-paper">{i + 1}</span>
              <div>
                <h3 className="text-lg font-bold md:mt-2">{title}</h3>
                <p>{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </Card>

      <Card title="What your tiger is telling you">
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {Object.entries(PET_STATES).map(([state, info]) => (
            <li key={state} className="text-center">
              <Tiger state={state} decorative className="mx-auto w-full max-w-40" />
              <h3 className="mt-2 text-lg font-bold"><span aria-hidden="true">{info.icon}</span> {info.label}</h3>
              <p>{info.meaning}</p>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="How money habits show">
        <dl className="grid gap-x-8 sm:grid-cols-2">
          {HABITS.map(([habit, effect]) => (
            <div key={habit} className="border-b border-sand py-3">
              <dt className="font-bold">{habit}</dt>
              <dd>{effect}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Message title="You can always recover">
        Your tiger never dies. After every 12 months you get a report, then choose to keep playing or finish.
      </Message>
      <div><Button to="/">Back to the menu</Button></div>
    </div>
  );
}
