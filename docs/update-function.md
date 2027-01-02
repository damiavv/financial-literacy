# The update function

**Owner:** Member 1
**For:** Members 2, 3 and 4, whose modules change money or pet stats
**Read with:** `CLAUDE.md` (Effects)

`applyEffects` in `server/src/game/update.js` is the only code that changes a game's money, pet stats, loans and investments. Your rules return a list of effects; your route passes the list to it.

## 1. How to use it

```js
await db.transaction(async (tx) => {
  const state = await loadOwnGameState(tx, req.params.gameId, req.user.id);
  // Check the step here, and work out the effects from the state.
  const result = await applyEffects(tx, state.id, effects, { type: 'event' });
  // Move the step here, in the same transaction.
  return result;
});
```

- **Load the game with `loadOwnGameState` in every route.** It refuses a wrong id and another player's game with the same "not found" message. `loadGameState` and `applyEffects` do not check who owns the game.
- **Check the step inside the transaction.** This is what stops a double click from working twice.
- **Inside the transaction, use only `tx`, never `db`.** Changes made with `db` are not undone when the transaction fails, and may be refused because the database is locked. Starting another `db.transaction` inside it waits forever.
- If anything fails, the whole transaction is undone. Do not catch the error and carry on.

**Options**

| Option | When |
|---|---|
| `type` | `salary`, `budget`, `purchase` or `event`. Needed when the list changes money with a number change. Record actions set their own type |
| `itemKey` | The shop item. Needed for a `purchase`, and not allowed for anything else |

**What it returns:** `state` (the new game state), `moneyChanges` and `statChanges` (each with its reason, ready to show), and `goalReached`.

## 2. Effects

**Number change:** `{ target, change, reason }`

- Money targets, in sen: `unallocated`, `needs`, `wants`, `savings`.
- Stat targets: `hunger`, `cleanliness`, `happiness`, `health`. They stay between 0 and 100, and only the real change is recorded.
- A change of 0 is allowed and records nothing.

**Record action:** `{ action, details, reason }`

| Action | Details | Money it moves |
|---|---|---|
| `take_loan` | `amountBorrowedSen`, `amountOwedSen` (with the fee), `monthlyRepaymentSen` | Needs +, debt + |
| `repay_loan` | `loanId`, `amountSen` | Unallocated −, debt − |
| `buy_investment` | `optionKey`, `amountSen` | Savings −, investments + |
| `sell_investment` | `investmentId` | Investments −, savings + |
| `update_investment_value` | `investmentId`, `newValueSen` | Investments + or − |

Never add a number change for money that a record action already moves. "Reach goal" cannot be sent: the function checks the goal itself after the whole list.

**Order matters.** Each effect is checked in turn, and no balance may go below 0 at any point. Put money coming in before money going out, for example the loan before the vet bill.

## 3. The game state

`loadOwnGameState` and `loadGameState` return:

| Field | Holds |
|---|---|
| `id`, `userId`, `monthlyRecordId` | Ids |
| `month`, `step`, `week` | Progress. `week` is empty outside Care |
| `stats` | `hunger`, `cleanliness`, `happiness`, `health` |
| `money` | `unallocated`, `needs`, `wants`, `savings`, in sen |
| `loans`, `investments`, `goals` | Every row, including paid loans, sold holdings and reached goals |

For totals, use `totalDebt(state)` and `totalInvestments(state)` from `server/src/game/state.js`.

### What the game routes send

`server/src/routes/games.js` has `GET /api/games` (the player's games), `POST /api/games` (starts one), `GET /api/games/:gameId`, `POST /api/games/:gameId/next-month` (only on the result step; pays the salary, then takes loan repayments), `POST /api/games/:gameId/finish` (only when the yearly report is due) and `DELETE /api/games/:gameId`. Each game is sent as `{ id, month, step, week, yearlyReportDue, stats, petState, problems, money }`. `petState` and `problems` come from Member 3's `getPetState` (`docs/member3-pet-rules.md`, section 7).

**These routes are switched on** in `server/src/app.js`. Member 2's login check, `requireUser`, sets `req.user` to `{ id, username, role }`, or refuses with status 401. Pass it to your own routes the same way:

```js
app.use('/api/games', gameRoutes({ db, requireUser }));
```

## 4. What it refuses

- **The player's problem** (not enough money, a finished game, a loan or holding that is not active): an `AppError` with a message for the player.
- **A mistake in our code** (no reason, unknown target, part of a sen): a `TypeError`. The player sees only a general error, and the details go to the server log.

## 5. What your module must still check

The function checks that the changes are valid, not that they are allowed by your rules:

- **Member 2:** the step, item prices, and that the budget leaves unallocated at 0.
- **Member 3:** the loan limit, the RM10 minimum, valid fund names, the 3-month lock, and which steps allow buying and selling. `takeLoan` must add the fee and the monthly repayment. Loan and investment numbers go in `server/src/config/finance.js`, which already has the goal reward (+20 happiness).
- **Member 4:** turn each stored `take_loan` item (`amount_sen`) into Member 3's full `takeLoan` action first. The function refuses the stored form.
- **Everyone:** `update_investment_value` is refused twice in one list, but only the monthly step stops it from running again in the same month.
