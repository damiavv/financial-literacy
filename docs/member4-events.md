# Member 4: life events

**Owner:** Member 4
**Status:** draft for team feedback. Nothing here is a team decision yet.
**Read with:** `CLAUDE.md` (Game loop, Effects, Preventing stuck players), `docs/member3-interface.md` (savings and loans) and `docs/member3-pet-rules.md` (pet stats, sickness event).

This file lists the 20 life events, their choices, effects and lessons, how an event is picked, the events API, the admin rules, the end-of-month result screen, the tests, and a checklist of every Member 4 task (section 11).

**Every amount and stat change is a `TODO: placeholder`.** Amounts are sized for Damia's placeholder salary of RM1,000 a month (food RM70, soap RM35, toy RM30), so they can be rescaled if those change. Unspent Needs and Wants money carries over to the next month (Damia), so events can be paid from it. In the seed data file every amount is stored in whole sen (RM80 = 8000).

**Wording is a draft in English.** Target age group and language are still open decisions, so the text may change.

---

## 1. Rules every event follows

1. **Three choices.** Each choice has a short result text, a list of [effects](../CLAUDE.md#effects) (each with a reason the player sees) and a lesson of 1-2 supportive sentences.
2. **At least one free choice that is always available.** It costs no money and has a fair consequence the player can recover from. In the tables it is marked **(free)**.
3. **Loans are only an extra option.** A loan choice is shown only if Member 3's `canTakeLoan` allows it; otherwise it is greyed out with the reason.
4. **Paying needs enough money.** A choice that pays from Savings, Needs or Wants is available only if that balance covers the whole cost (`canAffordFromSavings` for Savings). Otherwise it is greyed out with the reason, for example "You need RM80 in Savings for this".
5. **Bonus money goes into Unallocated**, and the player budgets it next month.
6. **No shaming.** Lessons explain the trade-off. They never call a choice stupid or wrong.

### How each payment type becomes effects

| Pays from | Effects |
|---|---|
| Savings | Member 3's `payFromSavings` (savings −cost) |
| Needs or Wants | Number change: needs or wants −cost |
| Loan | Member 3's `takeLoan` ("take loan" record action: the borrowed amount goes into Needs), then needs −cost to pay the bill. The player sees the total owed, for example "RM88 repaid over 3 months" |
| Bonus | Number change: unallocated +amount |

### How a choice is stored

Each choice's effects are stored as a JSON list in `event_choices.effects` (`docs/database.md`). Example for "Borrow to pay the vet":

```json
[
  {"action": "take_loan", "amount_sen": 8000, "reason": "Borrowed for the vet"},
  {"target": "needs", "change": -8000, "reason": "Paid the vet"},
  {"target": "health", "change": -10, "reason": "Treated early, so only a little health lost"}
]
```

When the player chooses, the server calls Member 3's `takeLoan` for the `take_loan` item, so the fee and repayments always follow the current finance rules.

**Whether a choice is available is worked out from its effects**, so no extra column is needed:

| The effects contain | The choice is available only if |
|---|---|
| A minus change on Savings | Savings covers it (`canAffordFromSavings`) |
| A minus change on Needs or Wants, with no loan | That balance covers it |
| `take_loan` | `canTakeLoan` allows it |
| None of these | Always (this is a free choice) |

---

## 2. The 20 events

Kinds: 5 pet emergencies, 5 player expenses, 5 temptations, 5 bonuses.

### Pet emergencies

#### E01 Your tiger is sick
*Your tiger is sneezing and won't eat. The vet says treatment costs RM80.*
Sizes from `docs/member3-pet-rules.md` section 5.

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Pay the vet from savings | Savings RM80 | health −10 | Treated early, so your tiger bounces back fast. *An emergency fund turns a scary surprise into a small bump.* |
| Borrow to pay the vet | Loan RM80 (RM88 owed) | health −10 | Your tiger is treated, and you'll repay RM88 over 3 months. *Borrowing helps in a pinch, but it costs extra.* |
| Wait and care at home **(free)** | — | health −55 | Your tiger gets sick and needs a few weeks of good food and baths to recover. *Saving a little each month means next time you can pay for care straight away.* |

#### E02 Hurt paw
*Your tiger slipped while playing and is limping. The clinic charges RM50.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Go to the clinic | Savings RM50 | health −5 | The paw is bandaged and heals quickly. *Small emergencies are what savings are for.* |
| Borrow for the clinic | Loan RM50 (RM55 owed) | health −5 | The paw heals; the loan is repaid over 3 months. *A loan solves today's problem but takes from future months.* |
| Rest at home **(free)** | — | health −20, happiness −10 | The paw heals slowly and your tiger is bored indoors. *Free options often cost time and comfort instead of money.* |

#### E03 Fleas!
*Your tiger keeps scratching. A flea treatment costs RM40.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Buy the flea treatment | Savings RM40 | cleanliness +10 | The fleas are gone in a day. *Spending a little early can stop a problem from growing.* |
| Borrow for the treatment | Loan RM40 (RM44 owed) | cleanliness +10 | Fleas gone, loan to repay. *Even small loans add a fee, so they're best for things you can't put off.* |
| Comb them out yourself **(free)** | — | cleanliness −15, happiness −10 | It works, slowly, and your tiger is grumpy. *Doing it yourself saves money but takes effort.* |

#### E04 The neighbour's flowerpot
*Your tiger knocked over the neighbour's flowerpot. A new one costs RM40.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Pay from your fun money | Wants RM40 | — | The neighbour is happy, and your savings are untouched. *Fun money can cover small surprises too.* |
| Pay from savings | Savings RM40 | — | Sorted quickly. *That's what an emergency fund is for, so remember to top it up.* |
| Help in their garden instead **(free)** | — | cleanliness −15 | You spend Saturday digging, and your tiger gets very muddy. *Sometimes you can pay with time instead of money.* |

#### E05 Vaccination reminder
*The clinic reminds you that your tiger's yearly vaccine is due. It costs RM60.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Book the vaccine | Savings RM60 | health +10 | Quick and easy. *Costs you know are coming are easier when you save for them ahead.* |
| Go to the free community vaccine day **(free)** | — | health +10, happiness −10 | Free, but the queue was long and noisy. *It's worth looking for free or cheaper options before you pay.* |
| Skip it this year **(free)** | — | health −10 | Your tiger is a little less protected. *Skipping prevention can lead to bigger bills later.* |

### Player expenses

#### E06 Cracked phone screen
*You dropped your phone and the screen cracked. Repair costs RM150.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Repair it from savings | Savings RM150 | — | Good as new. *Savings let you fix things without stress.* |
| Borrow for the repair | Loan RM150 (RM165 owed) | — | Fixed, with 3 repayments ahead. *Before borrowing, ask: can this wait?* |
| Keep using it carefully **(free)** | — | happiness −5 | It still works, just not as nicely. *Not every problem needs fixing right away.* |

#### E07 Bicycle breaks down
*Your bicycle's chain snapped. The repair is RM100.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Fix it from savings | Savings RM100 | — | Back on the road. *An emergency fund keeps daily life running smoothly.* |
| Borrow for the repair | Loan RM100 (RM110 owed) | — | Fixed, with repayments for 3 months. *Loans make next month's budget tighter.* |
| Walk and take the bus **(free)** | — | happiness −10, cleanliness −5 | Longer trips mean less playtime with your tiger. *Free choices can still cost you time.* |

#### E08 Leaking pipe
*A pipe under the sink is leaking. A plumber charges RM70.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Call the plumber | Savings RM70 | — | Fixed properly in an hour. *Home repairs are a common reason to keep savings.* |
| Borrow for the plumber | Loan RM70 (RM77 owed) | — | Fixed, loan to repay. *Borrowing for repairs is fine sometimes, but savings cost nothing extra.* |
| Fix it yourself **(free)** | — | cleanliness −15, happiness −5 | It took all weekend, and the floor got wet and messy. *DIY saves money if you're ready for the effort.* |

#### E09 Course book needed
*Your class needs a new book. A new copy costs RM60.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Buy it new | Savings RM60 | — | Fresh and clean. *Planned expenses are easier when you know about them early.* |
| Buy a second-hand copy | Needs RM20 | — | Same book, a third of the price. *Comparing options can save a lot.* |
| Borrow it from the library **(free)** | — | happiness −5 | Free, but you had to wait for it. *Free resources are there for everyone, so use them!* |

#### E10 A friend asks to borrow money
*A friend is short this month and asks to borrow RM50.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Lend RM50 from savings | Savings RM50 | happiness +5 | Your friend is grateful. *Only lend what you could manage without if it isn't paid back.* |
| Lend RM20 from your fun money | Wants RM20 | happiness +5 | You helped in a way that fits your budget. *You can help without risking your own needs.* |
| Kindly say no **(free)** | — | — | Your friend understands. *Saying no to protect your budget is okay.* |

### Temptations

#### E11 Flash sale on sneakers
*Your favourite sneakers are on sale for RM120, today only!*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Buy with fun money | Wants RM120 | happiness +10 | New sneakers! *Spending your Wants money on something you love is what it's for.* |
| Buy with savings | Savings RM120 | happiness +10 | New sneakers, but your emergency fund is smaller. *"Today only" is a trick to rush you, so check your plan first.* |
| Skip it **(free)** | — | — | Your money stays where you planned it. *There will always be another sale.* |

#### E12 Buy now, pay later phone
*A new phone costs RM600. The shop offers "buy now, pay later".*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Buy now, pay later | Loan RM600 (RM660 owed) | happiness +15 | You have the new phone, and repayments for the next 3 months. *"Pay later" is still a loan, with fees on top.* |
| Pay in full from savings | Savings RM600 | happiness +15 | New phone, no debt, but much smaller savings. *Big buys are best planned for with a savings goal.* |
| Keep your current phone **(free)** | — | — | It still works fine. *Wanting something new is normal; waiting is a choice too.* |

#### E13 Concert night
*Friends invite you to a concert. Tickets are RM150.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Go to the concert | Wants RM150 | happiness +15 | An amazing night! *Fun is part of a healthy budget when it fits your plan.* |
| Suggest a picnic instead | Wants RM20 | happiness +10 | Everyone had fun for much less. *Cheaper plans can be just as fun.* |
| Stay home **(free)** | — | happiness −5 | A quiet night in. *Missing out sometimes is okay; there will be other nights.* |

#### E14 Limited-edition tiger toy
*An advert shows a "limited edition" tiger toy for RM80.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Buy the limited edition | Wants RM80 | happiness +10 | Your tiger loves it! *"Limited edition" makes things feel urgent; check whether it's worth it to you.* |
| Buy a normal toy | Wants RM20 | happiness +8 | Almost as much fun for a quarter of the price. *The cheaper option is often nearly as good.* |
| Make a toy from a cardboard box **(free)** | — | happiness +5 | Your tiger is thrilled with the box. *Fun doesn't always need money.* |

#### E15 Free trial ending
*Your streaming free trial ends tomorrow. After that it's RM30 a month.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Keep the subscription | Wants RM30 | happiness +5 | More shows to watch. *Small monthly costs add up, so review them often.* |
| Share a family plan | Wants RM10 | happiness +5 | Same shows, lower cost. *Sharing can cut costs a lot.* |
| Cancel before it renews **(free)** | — | — | No charge. *Set a reminder when a free trial starts.* |

### Bonuses

All bonus choices are free, so the free-choice rule is always met.

#### E16 Birthday money
*Your family sends RM100 for your birthday!*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Add it all to next month's budget **(free)** | — | unallocated +100 | Extra money to plan with. *Planning surprise money helps it go further.* |
| Treat yourself now (RM30) **(free)** | — | unallocated +70, happiness +10 | A little treat, and the rest to plan with. *Enjoying part of a gift and saving the rest is a good balance.* |
| Buy your tiger extra food (RM30) **(free)** | — | unallocated +70, hunger +15 | A happy, full tiger. *Using extra money on needs gives your budget breathing room.* |

#### E17 Weekend job offer
*A shop offers you weekend shifts this month.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Work every weekend **(free)** | — | unallocated +150, happiness −10, cleanliness −10 | Good pay, but you're tired and your tiger misses you. *Extra income costs time; balance both.* |
| Work one weekend **(free)** | — | unallocated +70, happiness −5 | A bit of extra money and still time to play. *A little extra income can make a real difference.* |
| Say no and rest **(free)** | — | happiness +5 | A relaxing month with your tiger. *Rest matters too.* |

#### E18 You won a prize!
*Your drawing won a contest. Choose RM200 cash or a pet supplies hamper.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Take the cash **(free)** | — | unallocated +200 | RM200 to plan with next month. *Cash gives you the most choice.* |
| Take the hamper **(free)** | — | hunger +20, cleanliness +20, happiness +10 | Food, soap and toys for your tiger! *Supplies you'd buy anyway are as good as money saved.* |
| Half cash, half supplies **(free)** | — | unallocated +100, hunger +10, cleanliness +10 | A bit of both. *Splitting is a smart way to cover today and tomorrow.* |

#### E19 Clear out old things
*You find clothes and games you no longer use. They could sell for RM80.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Sell everything **(free)** | — | unallocated +80, happiness −5 | RM80 earned, but packing parcels took the whole weekend. *Unused things can turn into money.* |
| Sell a few things **(free)** | — | unallocated +40 | A quick RM40. *Even a small clear-out helps.* |
| Keep everything **(free)** | — | — | Nothing changes. *That's fine; just ask yourself if you'll use them.* |

#### E20 Your tiger in an advert
*A pet food brand wants your tiger in an advert and offers RM120.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Accept the job **(free)** | — | unallocated +120, happiness −10, cleanliness −10 | RM120 earned after a long, muddy outdoor shoot. *Earning money takes effort, so it's worth spending wisely.* |
| Accept and give RM20 to an animal shelter **(free)** | — | unallocated +100, happiness −5 | You earned money and helped other animals. *Giving a little feels good and can fit any budget.* |
| Say no thanks **(free)** | — | — | Your tiger stays a regular tiger. *Not every offer is worth your time.* |

---

## 3. Picking the event

- The server picks the month's event when Care week 4 ends, saves it on the game, and moves to the `event` step. Refreshing cannot change it.
- **No repeats until every available event has appeared** (`CLAUDE.md`). The server picks at random from the available events not yet shown in this round of events. When none are left, a new round starts and all of them can appear again.
- "Available" means the event exists and an admin has not switched it off. If an admin adds an event mid-game, it joins the current round.
- A round ends as soon as every event that is active now has appeared in it. An event switched off mid-round no longer counts, so the round can end early.
- *Suggestion, not built:* when a new round starts, don't pick the event that ended the last round, so the player never sees the same event two months in a row. Today this can happen about once in 20 round starts.
- The random source is passed into the rule, so tests can fix the pick (as in Member 3's rules).
- If no event is active, `pickEvent` throws an error, so the admin screen must not let an admin switch off the last active event.
- Code: `server/src/events/pick.js`, tests in `server/test/pick-event.test.js`.

## 4. Rule functions (plan)

Plain server functions: no database or HTTP inside.

| Function | Returns |
|---|---|
| pickEvent(events, history, random) | the event for this month |
| getChoiceOptions(state, event) | each choice in position order: `{ id, position, label, free, available, unavailableReason?, note? }`. A loan choice has a note with the total to repay |
| resolveChoice(state, event, choiceId) | `{ choice, effects }`: the stored choice row (label, result text, lesson) and the effects for `applyEffects`, with each stored `take_loan` turned into Member 3's full action. Refuses a choice from another event (400) or one the player cannot take now (409, with the reason) |
| validateEvent(event) | for the admin screen: every rule in section 6, with a clear message for each problem |

`getChoiceOptions` and `resolveChoice` are in `server/src/events/choices.js`. They check every balance the effects take, in their order, the same way `applyEffects` does, so a choice shown as available is never refused later.

## 5. Events API

Every route checks that the player is logged in and owns the game, validates the input on the server, and returns clear errors. A request in the wrong step is refused with the reason.

| Method and path | What it does |
|---|---|
| `GET /api/games/:gameId/event` | This month's event and its three choices, each with "available" and the reason if not. Only in the `event` step |
| `POST /api/games/:gameId/event/choose` | Body: `choiceId`. Checks the choice belongs to this month's event and is still available, then sends its effects to Member 1's update function, saves the choice in `event_history`, and moves to `result`, all in one transaction. A second click is refused because the step is already `result` |
| `GET /api/games/:gameId/result` | Everything the result screen needs (section 7). Only in the `result` step |

**Built** in `server/src/routes/events.js` (`eventRoutes({ db, requireUser })`, switched on in `server/src/app.js`), with the database work in `server/src/events/play.js` and tests in `server/test/event-routes.test.js`. Choosing does all of this in one transaction, as "Steps" in `CLAUDE.md` says: the choice's effects, Member 3's `updateInvestments` for every active holding, the monthly snapshot from Member 3's `getMonthlySnapshot` saved in `monthly_records` (which closes the month for `GET finance/history`), the choice saved in `event_history`, and the move to `result`.

**Admin routes.** Only users with the admin role; players get 403 "Only admins can manage life events.", and someone not logged in gets Member 2's 401. Built in `server/src/routes/admin-events.js` as `adminEventRoutes({ db, requireUser })`. A refused event (400) also sends `problems`, the list of every problem with its field.

**Not switched on yet.** Like Damia's game routes, they need Member 2's login check, a middleware that sets `req.user` to `{ id, role }` or refuses with 401. Then add this line to `server/src/app.js`, before `apiNotFound`:

```js
app.use('/api/admin/events', adminEventRoutes({ db, requireUser }));
```

| Method and path | What it does |
|---|---|
| `GET /api/admin/events` | All events, including inactive ones, with their category and whether they have been used in a game |
| `GET /api/admin/events/:eventId` | One event with its three choices |
| `POST /api/admin/events` | Creates an event and its three choices together. Refused if `validateEvent` finds any problem |
| `PUT /api/admin/events/:eventId` | Updates an event and its choices together, or switches it on or off. Same checks as creating |
| `DELETE /api/admin/events/:eventId` | Deletes an event never used in a game. A used event is switched off instead, as `docs/database.md` says |

**Admin screen.** `/admin/events` lists every event, with Edit, Switch on/off and Delete (which asks first). `/admin/events/new` and `/admin/events/:eventId` hold the form. Admins type money in RM (a minus for money going out); the form sends it in sen. The server's `problems` are listed at the top and the fields are marked. Calls go through `client/src/lib/adminApi.js`, not Member 5's `api.js`, because the admin screen needs the server's own 403 and 404 messages and the `problems` list. `npm run dev:sample` uses made-up events from `client/src/sample/admin-events.js`.

Picking the event is not a route: Member 3's `care/end-week` route calls `pickEvent` when Care week 4 ends, and saves the event in `event_history`.

**Database functions behind the admin routes** are in `server/src/events/admin.js`: `listEvents`, `getEvent`, `createEvent`, `updateEvent` and `deleteEvent`. They do not check who is asking, so each admin route must check the admin role first. Also there:
- `addEvents(db, EVENTS)` for the seed script: adds the 20 events from `server/src/data/events.js`, all or none.
- `loadEventsForPicking(db)` gives `pickEvent` every event's `id` and `isActive`.
- An invalid event throws `EventValidationError` (status 400). Its `problems` list holds every problem with its field, for the admin screen.

## 6. Admin rules (what `validateEvent` checks)

Admin text is untrusted: it is saved as plain text and React shows it as text, never as HTML. All limits are `TODO: placeholder`.

**The event**
- Title 1-60 characters, description 1-300 characters.
- Category is one of `pet_emergency`, `player_expense`, `temptation` or `bonus`.
- Exactly three choices, in positions 1-3.

**Each choice**
- Label 1-60 characters; result text and lesson 1-200 characters each.
- 0-6 effects, each with a reason of 1-120 characters. A free choice can have no effects, for example "Kindly say no".
- A number change targets one of `unallocated`, `needs`, `wants`, `savings`, `hunger`, `cleanliness`, `happiness` or `health`. The change is a whole number and not 0.
- `unallocated` can only go up (bonuses). Events happen after budgeting, so there is never unallocated money to take.
- Money changes are between −RM1,000 and +RM500; stat changes are between −60 and +30.
- The only record action allowed is `take_loan`, stored as `{ action, amount_sen, reason }`, with an amount from 1 sen to RM1,000, followed by a minus change on Needs of the same amount. One loan per choice, and a loan choice cannot also take money from Wants or Savings. The other record actions belong to other modules or the server.

The limits are in `server/src/config/events.js`, the check in `server/src/events/validate.js`, and the 20 events in `server/src/data/events.js`.

**The whole event**
- At least one choice is free: no minus change on money and no loan. This is the always-available choice `CLAUDE.md` requires.

If anything fails, the response lists every problem with the field it belongs to, so the admin screen can show them all at once.

**Editing keeps the same choice rows.** When an admin updates an event, the server updates its three `event_choices` rows in place, matched by position. It never deletes them and creates new ones, because `event_history.choice_id` points to those rows. Replacing them would be refused by the database, or would break the history of past games. The admin can change a choice's text and effects, but not add or remove choices.

## 7. End-of-month result screen

Shown in the `result` step, built with Member 5's components. It reads what the server saved, so refreshing shows the same thing.

1. **The event and the choice made**, with the result text.
2. **Money changes this month**, each with its reason, for example "−RM80 Savings: paid the vet". Includes any loan taken and the investment updates that run after the event. Read from `transactions`.
3. **Pet changes**, each with its reason, for example "−10 health: treated early". Read from `stat_changes`.
4. **Your tiger now:** its state and list of problems, from Member 3's `getPetState`.
5. **Savings goal reached**, if it happened this month.
6. **The lesson**, shown last and clearly.
7. **A "Next month" button.** After every 12th month it leads to the yearly report (Member 5) instead.

Every change shows a + or − sign and words, not only a colour, for accessibility.

### Screens built (with sample data)

The event screen (`/games/:gameId/event`) and the result screen (`/games/:gameId/result`) are in `client/src/screens/EventScreen.jsx` and `ResultScreen.jsx`. They call the routes through `client/src/lib/eventsApi.js`. Until the real routes exist, `npm run dev:sample` uses `client/src/sample/game-events.js`. That file shows the exact responses the screens expect, so the server routes must send the same shapes. All money is in sen.

**`GET .../event`** → `{ month, petState, event: { title, description, category }, choices: [{ id, position, label, free, available, unavailableReason, note }] }`
- `free`: true for a free choice; the screen marks it "Free".
- `unavailableReason`: only when `available` is false, for example "You need RM80 in Savings for this. You have RM50."
- `note`: optional extra detail for an available choice, for example "RM88 to repay over 3 months" for a loan (from Member 3's `takeLoan`).

**`POST .../event/choose`** with `{ choiceId }` → the same as `GET .../result`.

**`GET .../result`** → `{ month, event, choice: { label, resultText, lesson }, moneyChanges, statChanges, stats, money, petState, goalReached, yearlyReportDue }`
- `moneyChanges` and `statChanges` are `[{ target, change, reason }]`, the shape Member 5's `ChangeList` takes. The update function returns money as `changeSen` and stats as `stat`, so the route renames them.
- `money` is `{ unallocated, needs, wants, savings }`; `stats` is the four pet stats.
- `moneyChanges` lists the event's money, any loan taken (the money into Needs and the amount now owed, target `debt`) and the month's investment updates (target `investments`). Salary, budget and Care purchases are left out.
- `statChanges` lists the stat changes with no week: the event's, and a savings goal reward. Care's weekly changes are left out.
- `goalReached` is true when a savings goal was reached this month. Both routes also send `problems`, like the game routes.

**"Next month"** calls Member 1's `POST /api/games/:gameId/next-month`, then opens `/games/:gameId`. After every 12th month the button is replaced by a link to the yearly report.

## 8. Tests

| Situation | Expected result |
|---|---|
| 20 events, 20 months | Each event appears once |
| Month 21 | A new round starts; any event can appear |
| An event switched off | Never picked |
| Refresh in the `event` step | Same event |
| Savings RM50, vet costs RM80 | "Pay from savings" unavailable, with the reason |
| Loans already at the 30% limit | Loan choice unavailable, with the reason |
| No money at all | The free choice is still available |
| Choose "Pay the vet from savings" | Savings −RM80, health −10 |
| Choose "Borrow to pay the vet" | One new loan owing RM88; Needs unchanged overall |
| Choose a bonus | Unallocated goes up by the bonus |
| Send an unavailable choice to the API | Refused; nothing changes |
| Choose twice (double click) | Second request refused; effects applied once |
| A choice from a different event | Refused |
| Another player's game | Refused |
| A player calls an admin route | Refused |
| Admin saves an event with no free choice | Rejected with the reason |
| Admin saves an event with two choices | Rejected |
| Admin text containing `<script>` | Saved and shown as plain text |
| Admin deletes a used event | Switched off, history kept |
| Admin deletes an unused event | Deleted |
| Admin edits a used event's choices | Same three choice rows, with new text; past history still shows the right choice |
| All 20 seed events | Pass `validateEvent` |

## 9. Questions for the team

**Damia (Member 1)**

1. **Answer to your question 3 in `docs/database.md`:** yes, the JSON effects list covers every event, including loans (as a `take_loan` item) and bonuses (unallocated +). Availability can be worked out from the effects (section 1). One thing is missing: `event_choices` needs a **result text** column (for example "Treated early, so your tiger bounces back fast"), separate from the label and the lesson. **Answered by Damia (2026-12-29):** `result_text` added to `event_choices`.
2. **Update function:** a loan choice adds money to Needs and then takes the cost from Needs in the same list. Please check "never below 0" after the whole list, or keep the loan first. **Answered by Damia (2026-12-30):** each effect is checked in order, so the loan must be listed first.
3. **Editing a used event:** if an admin changes a choice's text, old history will show the new text. Is that acceptable for v1? **Answered by Damia (2027-01-01):** yes. Past money and stat changes keep their original amounts and reasons.
4. **Who writes the `stat_changes` rows?** You decided the update function writes `transactions`. I assume it writes `stat_changes` too; the result screen reads both. **Answered by Damia (2026-12-30):** yes, it writes both.

**Member 3**

5. The sickness event uses your sizes. The other health changes (−5 to −20) are mine; please check they fit your recovery rules. **Answered by Member 3 (2027-01-01):** yes, keep them all. A fed and clean tiger gains 4 health a week, so it makes up a loss of 5 in 2 weeks, 10 in 3 weeks and 20 in 5 weeks. From the starting health of 90, none of them makes it sick (below 50).
6. E12 uses a loan for a want ("buy now, pay later"), and your rules put loan money into Needs. Is that fine for this one event, or should I drop it? **Answered by Member 3 (2027-01-01):** yes, keep it. The loan goes into Needs and the cost comes out of Needs straight away, and it teaches what borrowing for a want costs.

**Team**

7. Target age group and language, which affect the wording.

**Answered by Damia (2026-12-29):** unspent Needs and Wants money carries over; Member 1 builds the "Next month" route behind the result screen's button; the update function writes `transactions`; placeholder salary RM1,000.

## 10. What others need to do

- **Member 1:** call `pickEvent` when Care week 4 ends; the "Next month" route.
- **Member 2:** tell me if the salary or prices change, so I can rescale the amounts; the admin role from login.
- **Member 3:** answer questions 5-6; `canAffordFromSavings`, `canTakeLoan` and `takeLoan`; `getPetState` for the result screen.
- **Member 5:** a way to show an unavailable choice with its reason (not by colour alone), and components for money and stat changes with their reasons.

## 11. Member 4 checklist

Every Member 4 task, from `CLAUDE.md` (Team roles) and this file. Tick a box only after checking the work is in the repo. ⏳ marks a task that needs another member's work first.

### A. Planning (docs)
- [x] Draft of the 20 events: 5 pet emergencies, 5 player expenses, 5 temptations, 5 bonuses
- [x] Three choices per event, each with effects, result text and a lesson
- [x] At least one free, always-available choice in every event
- [x] Plans for the events API, admin rules, result screen and tests
- [x] Answer Damia's database question (JSON effects and `result_text`)
- [x] Mark Damia's answers in section 9

### B. Events data (code, on branch `feature/life-events`)
- [x] Data file with the 20 events, amounts in sen, in Damia's database format: `server/src/data/events.js`. Loaded by `npm run db:seed`
- [x] All 20 events pass `validateEvent` (`server/test/events.test.js`)

### C. Rule functions (server, no database)
- [x] `pickEvent`: random, no repeats until every active event has appeared, then a new round
- [x] `validateEvent`: three choices, one free, text and amount limits, `take_loan` before the cost
- [x] `getChoiceOptions`: which choices are available, and why not (uses Member 3's `canAffordFromSavings` and `canTakeLoan`)
- [x] `resolveChoice`: turn the chosen option into effects, converting `take_loan` with Member 3's `takeLoan`

### D. Events API (players)
- [x] `GET /api/games/:gameId/event`
- [x] `POST /api/games/:gameId/event/choose`, sending the effects to `applyEffects`, updating investments, saving the monthly snapshot and moving to `result`
- [x] `GET /api/games/:gameId/result`
- [x] Ownership, step and double-click checks

### E. Admin (event CRUD)
- [x] Database functions: list, read, create, update, delete (a used event is switched off), in `server/src/events/admin.js`
- [x] Admin API routes in front of them, in `server/src/routes/admin-events.js`
- [x] Switch the admin routes on in `server/src/app.js` (done by Member 2)
- [x] Refuse to switch off or delete the last active event, so `pickEvent` always has one to pick
- [x] Editing updates the same three choice rows, never deletes and recreates them
- [x] Admin screen in the frontend, with Member 5's components: list at `/admin/events`, form at `/admin/events/new` and `/admin/events/:eventId` (`client/src/screens/AdminEvents.jsx`, `AdminEventForm.jsx`)
- [x] Admin text shown as plain text, never as HTML
- [ ] A link to the admin screen for admins only ⏳ Member 2's login (the client needs to know the user's role)

### F. Screens (frontend, with Member 5's components)
- [x] Event screen: three choices; an unavailable one shows its reason, not only a colour (with sample data)
- [x] End-of-month result screen: money and stat changes with reasons, the tiger's state, the lesson, and the "Next month" button (with sample data)
- [x] Connect both screens to the real routes (the routes send the shapes the screens expect)
- [ ] Play a whole month in the browser to check it end to end ⏳ Damia's `next-month` route for the "Next month" button
- [x] Open the event screen when Care week 4 ends (Member 3's pet home screen has the button)

### G. Tests (Vitest)
- [x] `pickEvent` and `validateEvent`
- [x] Choices: not enough savings, loan limit, free choice always available, bonus into unallocated (`server/test/event-choices.test.js`)
- [x] Admin API: a player or someone not logged in is refused, problems listed, bad ids give "not found" (`server/test/admin-events-routes.test.js`)
- [x] Player API: double click, another player's game, wrong step, investments and snapshot (`server/test/event-routes.test.js`)
- [x] Admin database functions: event with no free choice rejected, text saved exactly as typed, history kept (`server/test/events-admin.test.js`)
- [x] Admin screen: list, switch on/off, delete after asking, create, edit, problems shown, HTML shown as text (`client/src/test/admin.test.jsx`)

### H. Waiting on others
- [x] Member 3: `canTakeLoan`, `takeLoan`, `canAffordFromSavings`, `getPetState`, and answers to questions 5-6
- [x] Member 2: login and the admin role
- [x] Damia: answer to question 3
- [ ] Team: target age group and language, then update the wording

### I. Every time work is handed in
- [ ] One line in `docs/changes.md` for each pull request or docs push
- [ ] Commit, push, open and merge the pull request yourself
