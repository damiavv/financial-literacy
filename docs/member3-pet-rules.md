# Member 3: pet stat rules and pet states

**Owner:** Member 3
**Status:** rules approved by Member 3. The numbers are placeholders, and the timing in the month still needs Member 1's and Member 2's agreement.
**Read with:** `CLAUDE.md` (Core idea, Game state, Effects) and `docs/member3-interface.md` (finance rules).

This file says how the pet's four stats change and which state the pet shows. The pet home screen is not covered here.

**Every number is a `TODO: placeholder`** to test in play. They all go in one pet config file on the server, never in components or routes.

---

## 1. The idea

Each month the pet gets hungrier, dirtier and less happy. The player spends Needs and Wants money to bring the stats back up. If they don't, health falls and the pet can get sick. This is how "Skips needs to save more → Hungry and dirty" in `CLAUDE.md` happens in the game.

## 2. Starting stats and monthly drop

| Stat | At the start of the game | Drop each month | The drop stops at |
|---|---|---|---|
| Hunger (100 = full; players see it as "Fullness") | 60 | −30 | 15 |
| Cleanliness | 60 | −25 | 15 |
| Happiness | 60 | −20 | 0 |
| Health | 90 | No monthly drop; see section 3 | n/a |

- The drop happens at the start of each month, **from month 2**, so the player sees it before budgeting.
- The drop stops at 15 so that one month of normal food and soap is always enough to lift a neglected pet out of "hungry" and "dirty".
- If a stat is already below the stopping point, for example after an event, the drop leaves it alone. It never raises a stat.

## 3. Health check

Runs once a month, when the player finishes Care and **before** the life event.

| Hunger and cleanliness after Care | Health |
|---|---|
| Both 40 or more, and happiness 40 or more | +15 |
| Both 40 or more, but happiness below 40 | +10 |
| Either one from 20 to 39 | −10 for each |
| Either one below 20 | −15 for each |

- If either stat is low, health does not recover that month.
- It runs before the event so that a pet made sick by an event still looks sick on the result screen.

## 4. Pet states

The state is calculated from the stats every time and never stored. The first match is shown:

| Order | State | When |
|---|---|---|
| 1 | Sick | Health below 50 |
| 2 | Hungry | Hunger below 40 |
| 3 | Dirty | Cleanliness below 40 |
| 4 | Happy | Happiness 70 or more |
| 5 | Healthy | None of the above |

A pet can be hungry and dirty at once, but only one state is drawn. The server therefore also returns a list of every current problem, so the screen can show them all with an icon and text.

## 5. Getting sick and recovering

**How the pet gets sick**

1. **Neglect:** the player skips food or soap, so health falls month by month.
2. **A sickness event:** the random life event for the month is "your pet falls sick".

**How the pet gets better:** by being kept fed and clean. Health then rises every month (section 3), and the pet stops being sick once health reaches 50. The pet never dies, so there is nothing to revive.

**What the vet is:** one of the choices in a sickness event. It is not a shop item or a button, and the player cannot visit the vet at any other time. Paying the vet means the sickness is treated early, so the pet loses only a little health.

Suggested choices for Member 4. The RM80 cost is the example from `CLAUDE.md`:

| Choice | Money | Health points | What happens to a fully healthy pet |
|---|---|---|---|
| Pay the vet from savings | −RM80 from Savings | −10 | Does not become sick, and is back to full health next month |
| Borrow to pay the vet | RM88 repaid over 3 months | −10 | Same as above |
| Wait | Free | −55 | Becomes sick. With good care it is no longer sick next month, and is back to full health in 4 months |

Waiting is the no-cost choice every event must have, so a player with no money is never stuck.

## 6. What the numbers do in play

I tested these with a small simulation of sections 2 to 4. "Normal care" means one month of food, soap and wants (+30, +25, +20).

| How the player plays | What happens |
|---|---|
| Normal care every month | Stays happy at 100 health |
| Skips everything for one month | Drops from happy to healthy, with no health lost. Becoming happy again takes a little extra spending on wants |
| Skips everything from the start | Hungry in month 2, sick in month 4 |
| Buys only wants | Happiness stays high, but hungry in month 2 and sick in month 4 |
| Neglects the pet for 4 months, then gives normal care | No longer sick after 3 months of care |

**The pet can always recover (design rule 2).** I tested starting stats from 0 to 100 in steps of 5, in every combination. With basic food and soap every month and no new events, the pet was out of sick, hungry and dirty by month 6 at the latest.

## 7. Rule functions

Plain server functions. The first two return number-change effects, each with a reason the player sees, such as "Your tiger got hungry this month".

| Function | Returns | Called by |
|---|---|---|
| applyMonthlyDrop(state) | effects on hunger, cleanliness and happiness | Member 2's start-of-month step, in the same transaction as the salary |
| checkHealth(state) | an effect on health | Member 1, when Care is finished |
| getPetState(state) | one state, plus the list of current problems | Pet home screen, Member 5 |

Both effect functions must run only once per month, so refreshing the page cannot repeat them.

## 8. What others need to do

- **Member 1:** confirm where the drop and the health check go in the month, and make sure each runs once.
- **Member 2:** set prices so that normal food (+30 hunger) and soap (+25 cleanliness) are affordable every month, even when loan repayments take the full 30% of salary.
- **Member 4:** use the event sizes in section 5, or agree on different ones with Member 3.
- **Member 5:** draw the five states in section 4 and a way to show several problems at once.

## 9. Questions to settle

1. **Is low happiness enough of a cost?** A player who buys needs but never wants keeps 100 health while happiness falls to 0. The only effect is slower recovery. For saving everything not to win (design rule 1), the final evaluation must count happiness. Its scoring is still an open team decision.
2. **Do the drops and limits feel right?** They depend on Member 2's prices and the game length, which are both undecided.
