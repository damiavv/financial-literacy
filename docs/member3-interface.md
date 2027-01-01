# Member 3: savings, investments and debt rules

**Owner:** Member 3
**Status:** decided by Member 3; the team left these choices to Member 3. Changes can be pushed directly to `main` and are recorded in `docs/changes.md`.
**Read with:** `CLAUDE.md` (Game state, Effects, Preventing stuck players) and `docs/changes.md`.

This file covers the finance rules: savings, the savings goal, loans, investments, the finance API and the monthly figures. The pet stat rules are in `docs/member3-pet-rules.md`. The pet home screen is also Member 3's and is not covered yet.

All amounts are whole sen (RM80 = 8000). Every number below goes in one finance config file on the server. Components and routes never hard-code them.

---

## 1. Already decided by Member 1 (not repeated here)

Game state fields, the effect format, record actions, the all-or-none update function, the monthly order, unallocated money, Member 2 taking the repayment at the start of the month, and the no-cost choice in every event. See `CLAUDE.md`.

## 2. Savings and emergency fund

- **One pot.** The emergency fund and the savings goal both use the one `savings` balance. There is no separate emergency pot.
  - Why: the game state already has one savings number. One pot also teaches the real trade-off: spending savings on an emergency slows progress towards the goal.
- Savings earn no interest (not in v1 scope).
- An event cost can be paid from savings only if savings covers the whole cost. Savings never go below 0.

## 3. Savings goal

| Setting | Value |
|---|---|
| Who sets it | The player. It is optional: they are asked when the game starts and can choose "Skip for now" |
| Allowed range for the first goal | 1 × to 3 × the monthly salary (`TODO: placeholder`, test in play) |
| First goal with high savings | If savings are already too high for that range (above about RM2,667 with a RM1,000 salary), the range is 1 × to 3 × the monthly salary above current savings |
| Setting it later | At the budget step, the player can set or change the goal until it is reached |
| After reaching it | The player can set a new goal at the budget step. There is only ever one unreached goal at a time |
| Range for later goals | 1 × to 3 × the monthly salary above the last reached target or the current savings, whichever is higher (`TODO: placeholder`) |
| What counts | The `savings` balance only. Investments and Needs/Wants money do not count |
| Reward | Happiness +20, once for each goal, with the reason "Savings goal reached!" The month it was reached is shown on the yearly and final reports |

- The target must also be at least one third of the monthly salary above the current savings (rounded up to a whole sen). This applies when setting and when changing the goal, so a player cannot collect the reward for a goal they have almost reached. The server checks both rules and explains any refusal.
- Why later goals start higher: otherwise a player could move money between savings and investments and collect the reward again without saving anything new. Small steps would also make goals a cheap replacement for buying wants.
- Skipping the goal has no penalty; the player only misses the reward. Savings still work as the emergency fund.
- While the player chooses, show roughly how much they would need to save each month to reach the target.
- Why a range: without a minimum, a RM1 goal would earn the full reward. Without a maximum, a player could set a goal they cannot reach.
- The reward is never money. A money reward would make saving everything the best strategy (design rule 1).
- As `CLAUDE.md` already says, the goal stays reached even if savings drop later.

## 4. Loans

| Setting | Value |
|---|---|
| How to take one | Only through an event choice that offers a loan (Member 4). There is no "borrow" button on the finance screen |
| Where the money goes | Into Needs, to pay the event cost (the "take loan" record action) |
| Cost | A flat fee of 10% of the amount borrowed, added when the loan is taken. Amount owed = borrowed + fee |
| Repayment | 3 equal monthly parts, taken from unallocated at the start of each month (Member 2 calls the rule). Any rounding remainder goes in the last part |
| Loan limit | All active loans' monthly repayments together may be at most 30% of the monthly salary |
| Early repayment | Not in v1 |

- If a new loan would break the limit, the loan choice is unavailable and the event screen says why. The no-cost choice is always available, so the player is never stuck.
- Repayments are always affordable: salary goes into unallocated before the repayment is taken, and repayments are at most 30% of salary.
- **Member 2 must check:** basic needs for a month must cost no more than 70% of the salary, or the loan limit does not protect them.

**Example (salary RM1,000 is only an example; salary is still undecided):**
The vet costs RM80, and the player borrows RM80. The fee is RM8, so RM88 is owed, repaid as RM29.33 + RM29.33 + RM29.34. The limit is RM300 a month, so with no other loans the player could borrow up to RM818.18.

## 5. Investments

Three options. Each month, every active holding gets one random outcome from its own table.

| Option | Risk | Monthly outcomes (chance → change) | Average per month |
|---|---|---|---|
| Steady Fund | Low | 80% → +0.5%, 20% → 0% | +0.4% |
| Balanced Fund | Medium | 25% → −3%, 50% → +1%, 25% → +5% | +1.0% |
| Growth Fund | High | 30% → −10%, 35% → +2%, 35% → +12% | +1.9% |

These are made-up game values, simplified so a short game shows the difference between risk levels. They are not real market figures, and the game must never present them as such.

| Rule | Value |
|---|---|
| Minimum investment | RM10 per purchase |
| Buying | At the budget step only. The money goes into Savings first, then buys the holding (as in `CLAUDE.md`) |
| Value updates | End of every month, including the month of purchase, after the life event. Server only |
| Lock period | A holding can be sold after it has had 3 monthly updates (bought in month 1 → sellable from month 4) |
| Selling | At the budget step only, on the finance screen. The whole holding is sold; its current value goes into Savings |
| Reports | Active holdings count at their current value in the yearly and final reports |

- The value is stored as whole sen, rounded to the nearest sen after each update. Changes are kept in basis points in the config (+0.5% = 50) to avoid decimals.
- Each update's effect reason names the fund and the outcome, for example "Growth Fund had a bad month: −10%". This meets design rule 3.
- The random source is passed into the rule, so tests can fix the outcome.
- Why a lock: it shows the difference between savings (always available for emergencies) and investments (money you can afford to lock away). Without it, investing would beat saving in every case.

## 6. Rule functions

Built in `server/src/finance/`, with the numbers in `server/src/config/finance.js` and tests in `server/test/finance-rules.test.js` and `finance-months.test.js`.

Plain server functions: no database or HTTP inside. Each one reads the state and returns effects or a value. All amounts are in sen. A refused action throws an `AppError` with a message for the player.

| Function | Returns | Called by |
|---|---|---|
| canAffordFromSavings(state, amount) | yes/no | Member 4 |
| payFromSavings(state, amount, reason) | one number-change effect | Member 4 |
| canTakeLoan(state, amount) | `{ allowed, reason }` | Member 4 |
| takeLoan(state, amount, reason) | one "take loan" record action. `details.amountOwedSen` is the total to repay | Member 4 |
| getRepaymentDue(state) | `{ totalSen, loans: [{ loanId, amountSen, reason }] }` | Member 2 (start of month), Member 5 |
| repayLoans(state) | a list of "repay loan" record actions | Member 2 (start of month) |
| buyInvestment(state, option, amount) | one "buy investment" record action. Options: `steady`, `balanced`, `growth`. List it after the money goes into Savings | Member 2 (budget step) |
| sellInvestment(state, investmentId) | one "sell investment" record action | Finance API |
| updateInvestments(state, random) | a list of "update investment value" record actions | Member 1 (end of month) |
| getGoalRange(state) | `{ minSen, maxSen }`, the targets allowed now | Finance API |
| validateGoal(state, target) | `{ allowed, reason }` | Finance API, Member 1 (new game) |
| getGoalProgress(state) | `{ target, saved, percent, reached, monthReached }`, or null if there is no goal | Member 5, pet home screen |
| getMonthlySnapshot(state, transactions) | the snapshot columns of `monthly_records`; see section 8. `transactions` are this month's rows, read after the investment updates | Member 1 (end of month) |

## 7. Finance API

Built in `server/src/routes/finance.js`, with tests in `server/test/finance-routes.test.js`. The screen is `client/src/screens/Finance.jsx`, at `/games/:gameId/finance`.

Every route checks that the logged-in player owns the game, validates the input on the server, and returns clear errors.

| Method and path | What it does |
|---|---|
| `GET /api/games/:gameId/finance` | `{ month, step, savings, unallocated, totalInvestments, totalDebt, nextRepayment, netWorth, goal, goalRange, loans, investments, lockMonths, funds }`, for the finance screen, the pet home screen and the dashboard. Net worth here includes unallocated money. `loans` are the active ones. `investments` are active and sold, each with `locked` and `sellableFrom` (a month). `funds` explains each fund's risk and monthly outcomes (`change` in basis points: 50 = 0.5%) |
| `PUT /api/games/:gameId/finance/goal` | Send `{ target }` in sen. Returns the same as `GET finance`. Changes the unreached goal, or sets a new one if there is none. Refused if it is out of range, less than one third of the monthly salary above current savings, or (after the start of the game) not the budget step |
| `POST /api/games/:gameId/investments/:investmentId/sell` | Sells one holding. Returns `{ finance, changes, goalReached }`. Refused if it is locked, already sold, or not in this game, or if it is not the budget step |
| `GET /api/games/:gameId/finance/history` | `{ records }`: the snapshots of finished months, oldest first, for the charts and the yearly and final reports |

Buying an investment is part of Member 2's budget submission, so Member 2's budget request includes the chosen option as well as the amount. `investing` in `server/src/finance/investments.js` gives the budget its funds, minimum and buying rule. Loans come only through Member 4's event choices.

## 8. Monthly snapshot (for Member 5)

Taken at the end of each month, after the life event and the investment updates:

month, salary received, repayment paid, spent on Needs, spent on Wants, added to Savings, invested, savings balance, unallocated balance, investments value, debt owed, net worth (savings + investments value − debt owed), goal percent (empty if no goal is set), goal reached, and the pet stats.

"Added to Savings" leaves out money moved on into an investment, as Member 5 asked, so the charts do not count it twice. Money from selling an investment is not counted as new saving.

Stored in `monthly_records`, one row per month (decided by Member 1).

## 9. What others need to do

- **Member 1:** store goals in `savings_goals`. Do not run "reach goal" when there is no unreached goal. Make sure `monthly_records` can hold the snapshot. Run `updateInvestments` at the end of each month.
- **Member 2:** add the investment option to the budget request. Call `repayLoans` at the start of each month. Keep basic needs at or below 70% of the salary.
- **Member 4:** offer a loan only as an extra choice, check `canTakeLoan`, and show the reason when it is unavailable.
- **Member 5:** use section 8 for the charts and the report. Include a "no goal set" version of the goal display. Tell Member 3 if you need another figure.

## 10. Still open (not Member 3's to decide alone)

- Salary amount and needs prices (Member 2, balance values)
- Game length is settled: continuous, with a yearly report every 12 months (see `CLAUDE.md`). A holding that is still locked when the player finishes counts at its current value.
- How the player evaluation is scored. Member 3 will supply any figure it needs.
