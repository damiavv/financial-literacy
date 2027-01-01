# Member 3: pet stat rules and pet states

**Owner:** Member 3
**Status:** rules approved by Member 3. Member 1 changed the monthly drop to a gradual weekly one and settled the timing (2026-12-29). The numbers are placeholders.
**Read with:** `CLAUDE.md` (Core idea, Game state, Effects) and `docs/member3-interface.md` (finance rules).

This file says how the pet's four stats change and which state the pet shows. The pet home screen is not covered here.

**Every number is a `TODO: placeholder`** to test in play. They all go in one pet config file on the server, never in components or routes.

---

## 1. The idea

Care lasts four in-game weeks. At the end of every week, the pet gets a little hungrier, dirtier and less happy. The player spends Needs and Wants money to make up for it. If they don't, health falls and the pet can get sick. This is how "Skips needs to save more → Hungry and dirty" in `CLAUDE.md` happens in the game.

## 2. Starting stats and weekly change

| Stat | At the start of the game | One normal item gives | Drop at the end of every week | The drop stops at |
|---|---|---|---|---|
| Hunger (100 = full; players see it as "Fullness") | 80 | +10 (food) | −10 | 20 |
| Cleanliness | 80 | +8 (soap) | −8 | 20 |
| Happiness | 80 | +7 (a want) | −7 | 0 |
| Health | 90 | n/a | No fixed drop; see section 3 | n/a |

- Stats carry on from month to month. They are never reset, and nothing extra drops at the start of a month.
- The drop always happens, even in a week when the player bought something. One normal item a week keeps a stat level; extra items raise it.
- The drop happens when the player ends the week, never in real time. The pet does not get worse while the player is away.
- **An item must never give more than the weekly drop for the same price as a normal item.** Otherwise players can skip weeks for free. A better item must cost more in proportion.
- A neglected stat needs extra items to recover, so catching up costs more in one go than steady care.
- If a stat is already below the stopping point, for example after an event, the drop leaves it alone. It never raises a stat.

## 3. Health check

Runs every week, right after the weekly drop. In week 4 it still runs **before** the life event.

| Hunger and cleanliness after the drop | Health that week |
|---|---|
| Both 40 or more, and happiness 40 or more | +4 |
| Both 40 or more, but happiness below 40 | +3 |
| Either one from 20 to 39 | −3 for each |
| Either one below 20 | −4 for each |

- If either stat is low, health does not recover that week.
- **Being hungry or dirty also makes the pet unhappy.** After the health change, happiness drops 5 extra if hunger is below 40, and 5 extra if cleanliness is below 40 (10 if both). It stops at 0. The reason is shown, for example "Your tiger is too hungry to play: −5 happiness".
- It must be weekly. A check only once a month lets players skip care early in the month and fix it just before the check.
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

1. **Neglect:** the player skips food or soap, so health falls week by week.
2. **A sickness event:** the random life event for the month is "your pet falls sick".

**How the pet gets better:** by being kept fed and clean. Health then rises every week (section 3), and the pet stops being sick once health reaches 50. The pet never dies, so there is nothing to revive.

**What the vet is:** one of the choices in a sickness event. It is not a shop item or a button, and the player cannot visit the vet at any other time. Paying the vet means the sickness is treated early, so the pet loses only a little health.

Suggested choices for Member 4. The RM80 cost is the example from `CLAUDE.md`:

| Choice | Money | Health points | What happens to a fully healthy pet |
|---|---|---|---|
| Pay the vet from savings | −RM80 from Savings | −10 | Does not become sick, and is back to full health within a month |
| Borrow to pay the vet | RM88 repaid over 3 months | −10 | Same as above |
| Wait | Free | −55 | Becomes sick. With good care it is no longer sick after 2 weeks, and is back to full health in 4 months |

Waiting is the no-cost choice every event must have, so a player with no money is never stuck.

## 6. What the numbers do in play

Tested with a small simulation of sections 2 to 4, without events. "Normal care" means one food, one soap and one want every week.

| How the player plays | What the pet looks like at the end of each month |
|---|---|
| Normal care every week | Stays happy at 100 health |
| Cares only every second week | Hungry in month 3, sick in month 5 |
| Skips one whole month after good care | Fullness falls from 80 to 40; no health lost, but it stays at 40 until the player buys extra food |
| Skips everything from the start | Hungry in month 2, sick in month 4 |
| Buys only wants | Happy in month 1, hungry in month 2, sick in month 4. Happiness falls from 80 to 45 in month 2 and 5 in month 3 |
| Neglects the pet for 4 months, then buys 2 extra food and 3 extra soap and gives normal care | No longer sick in the second month of care |

**No free skipping.** Every possible buying pattern was searched for the cheapest one that never costs health. In the long run it needs the full 4 food and 4 soap a month. (The earlier weekly rule needed only about two thirds of that.)

**Skipping with a cost is still possible.** A player who lets the pet go hungry again and again can roughly halve the food cost, but health then falls to between 50 and 75 and the pet is often shown hungry. The final evaluation counts health, so this lowers the player's result; see section 9.

**The pet can always recover (design rule 2).** Tested with starting stats from 0 to 100 in steps of 5, in every combination. With catch-up items in the first week (at most 4 food and 5 soap), then basic food and soap every week and no new events, the pet was out of sick, hungry and dirty within 17 weeks.

## 7. Rule functions

Built in `server/src/pet/rules.js`, with the numbers in `server/src/config/pet.js` and tests in `server/test/pet-rules.test.js`.

Plain server functions. The first two return number-change effects, each with a reason the player sees, such as "A week went by and your tiger got hungrier".

| Function | Returns | Called by |
|---|---|---|
| applyWeeklyDrop(state) | effects on hunger, cleanliness and happiness | `care/end-week` route (Member 3), when a week of Care ends |
| checkHealth(state) | an effect on health, and on happiness if the pet is hungry or dirty | `care/end-week` route, right after each weekly drop |
| getPetState(state) | `{ petState, problems }`: one state, plus the list of current problems (`sick`, `hungry`, `dirty`) | Pet home screen, Member 5 |

`checkHealth` needs the state after the drop: apply the drop with `applyEffects`, then pass the state it returns to `checkHealth`. The drop and the health check each run once per week, so refreshing the page cannot repeat them.

## 8. What others need to do

- **Member 1:** store the current week, and make sure the drop and the health check each run once per week.
- **Member 2:** record the week of each purchase. Set prices so that 4 food and 4 soap are affordable every month, even when loan repayments take the full 30% of salary, with some room for catch-up items after neglect (usually 2 food and 3 soap).
- **Member 4:** use the event sizes in section 5, or agree on different ones with Member 3.
- **Member 5:** draw the five states in section 4 and a way to show several problems at once.

## 9. Questions to settle

1. **Is low happiness enough of a cost?** A player who buys needs but never wants keeps 100 health while happiness falls to 0. The only effect is slower recovery. **Settled:** the final evaluation counts happiness and health, so neither skipping wants nor underfeeding the pet to save money wins (design rule 1). The rest of its scoring is still open.
2. **Do the drops and limits feel right?** They depend on Member 2's prices and the game length, which are both undecided.
