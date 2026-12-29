# Member 2: accounts, salary, budgeting and pet shop

**Owner:** Member 2
**Status:** draft. Rules marked *(decided)* come from `CLAUDE.md`, `docs/changes.md` or Member 3's docs. Everything marked *(proposed)* still needs Member 2's approval.
**Read with:** `CLAUDE.md` (Game loop, Game state, Effects, Security), `docs/member3-interface.md` (loans, investments), `docs/member3-pet-rules.md` (what items must do) and `docs/member4-events.md` (event costs, draft).

All amounts are stored as whole sen (RM80 = 8000). Salary, prices and item effects go in one config file on the server, never in components or routes. The RM1,000 salary used below is only an example; the real salary is not decided.

---

## 1. Accounts

**Rules (decided)**

- Register, log in, log out and session timeout. No guest play.
- Two roles: player and admin. Players can open only their own games.
- Passwords are hashed with bcrypt, cost 10 or higher, asynchronously. Maximum 72 UTF-8 bytes, checked on client and server.
- At most 5 failed logins per 15 minutes for each account and IP address together. A successful login resets the count.
- Every failed login shows the same message, whether or not the account exists.
- Sessions are stored in the database, in an httpOnly, Secure, SameSite cookie. Logging out ends the session on the server.
- Users can manage their own account.
- Passwords and hashes are never logged, returned or sent.

**Details (proposed)**

- Registering always creates a player. The server ignores any role sent by the client.
- The login limit also counts attempts on accounts that do not exist, so being blocked does not reveal whether an account is real.

## 2. Start of month

The server does this in one transaction (decided):

1. Add the salary to unallocated.
2. Take loan repayments from unallocated, using Member 3's `repayLoans`.
3. Move to the `budget` step.

- It runs once per month, so refreshing or clicking twice cannot repeat it.
- Event bonuses from last month are already in unallocated, so they are budgeted now too.
- Repayments always fit: they are limited to 30% of the salary, and the salary is added first.

## 3. Budget

**Rules (decided)**

- Split all of unallocated between Needs, Wants, Savings and, optionally, Investments. Unallocated must be 0 to continue.
- Refuse negative amounts, amounts that are not whole sen, and totals above or below unallocated. Say why.
- For Investments, the player picks a fund (Steady, Balanced or Growth) as well as an amount. The minimum is RM10 per purchase.
- Investment money goes into Savings first, then Member 3's `buyInvestment` buys the holding.
- Confirming applies the whole split and moves to `care`, week 1, in one transaction.
- The player returns to the pet home screen afterwards.

Setting a savings goal and selling investments also happen in this step, but they belong to Member 3's finance screen.

**Screen (proposed)**

- Show how much is left to split, updated as the player types. The server still does the real check.
- Show this month's salary, any repayment taken and any bonus, so the player sees where the total comes from.

## 4. Pet shop

**Rules (decided)**

- Open only during the `care` step. Care lasts four in-game weeks, and the player can buy items in each one.
- Food and soap are paid from Needs. Toys and accessories are paid from Wants.
- Refuse a purchase if the balance is too low, and say why. Balances never go below 0.
- Record the week of each purchase.
- Show the stat change, the money change and the reason straight away.

**Item effects (Member 3's placeholders)**

| Item | Paid from | One normal item gives | Weekly drop it makes up for |
|---|---|---|---|
| Food | Needs | +10 hunger (shown as "Fullness") | −10 |
| Soap | Needs | +8 cleanliness | −8 |
| Toy or accessory | Wants | +7 happiness | −7 |

**Limits on prices (decided)**

- 4 food and 4 soap, one of each per week, must cost at most 70% of the salary. This keeps needs affordable even when repayments take the full 30%.
- Leave some room for catch-up items after neglect, usually 2 food and 3 soap.
- A better item must cost more in proportion. Otherwise players can skip weeks for free.

Example with a RM1,000 salary: 4 food and 4 soap must cost RM700 or less, with room for catch-up items.

## 5. Income and expense tracking

- Every salary, repayment, budget split and purchase is recorded in `transactions` with its reason. Purchases also store the week.
- Member 3's monthly snapshot needs these figures from this module: salary received, repayment paid, spent on Needs, spent on Wants, added to Savings, and invested.
- The player can see a list of this month's income and spending (proposed).

## 6. API (proposed)

Every route validates its input on the server. Every game route also checks that the player owns the game.

| Method and path | What it does |
|---|---|
| `POST /api/auth/register` | Creates a player account |
| `POST /api/auth/login` | Logs in and starts a session |
| `POST /api/auth/logout` | Ends the session on the server |
| `GET /api/account` | Shows the user's own account, never the password hash |
| `PUT /api/account` | Updates the user's own account |
| `DELETE /api/account` | Deletes the user's own account |
| `POST /api/games/:gameId/budget` | Confirms the split, with the fund if investing. Refused outside the `budget` step |
| `GET /api/games/:gameId/shop` | Items, prices and effects |
| `POST /api/games/:gameId/shop/buy` | Buys an item. The request includes the week; refused outside `care` or if the week is not the current one |
| `GET /api/games/:gameId/transactions` | Income and spending, by month |

Ending a week of Care is Member 3's route (`care/end-week`), not this module's.

## 7. Tests

| Situation | Expected result |
|---|---|
| Register with valid details | Account created with the player role |
| Register with a password over 72 bytes | Rejected |
| Correct password | Logged in |
| Wrong password, or an account that does not exist | Same general error message |
| Login after 5 failures in 15 minutes | Blocked |
| Successful login after 4 failures | Count resets |
| Using the old session after logout | Refused |
| Opening another player's game | Refused |
| Salary RM1,000, repayment RM100 | Unallocated is RM900 |
| Salary RM1,000, last month's bonus RM100, no loan | Unallocated is RM1,100 |
| Page refreshed after salary | Salary and repayment are not repeated |
| RM900 available, RM900 split | Moves to `care`, week 1 |
| RM900 available, RM800 split | Cannot continue, RM100 left |
| RM900 available, RM950 split | Rejected, nothing changes |
| Negative amount in the split | Rejected, nothing changes |
| RM100 invested in a chosen fund | Holding of RM100 created; Savings does not keep the RM100 |
| Investing RM5, or without choosing a fund | Rejected, nothing changes |
| Budget confirmed twice | Second request refused |
| Needs RM20, food RM30 | Rejected, Needs stays RM20 |
| Buying a toy | Paid from Wants, Needs unchanged |
| Buying outside `care`, or for an old week | Refused |
| Prices in the config file | 4 food and 4 soap cost at most 70% of the salary |

## 8. Answered since the first draft

| Question | Answer |
|---|---|
| What if a repayment is more than unallocated? | It cannot happen. Repayments are at most 30% of the salary, and the salary is added first (`docs/member3-interface.md`, section 4) |
| How much do items change stats? | Member 3 set placeholder values (section 4 above) |

## 9. Still open

**Member 1**

1. JavaScript or TypeScript, and which test tool?
2. Where are owned toys and accessories stored? Or are they used once, like food?
3. Where are failed logins counted? Counts kept in memory are lost whenever Render restarts, so this may need a table.
4. How is the first admin account created? For example, by the seed script.
5. Who builds the route that starts the next month when the player leaves the result screen? This module supplies the salary and repayment rule.
6. Does the update function write the `transactions` rows, or does each module?

**Team**

7. What are the salary and the item prices? Member 4 is waiting for the salary to rescale the event amounts.
8. Does unspent Needs and Wants money carry over to the next month? Member 4 asks this too, because some events are paid from Needs or Wants.
9. How long before a session times out?
10. Do players log in with a username or an email address?

## 10. What others need from this module

- **Member 1:** the start-of-month rule, to run when a new game or month starts.
- **Member 3:** the chosen fund and amount in the budget request, the week of each purchase, and prices within the limits in section 4.
- **Member 4:** the salary, and an answer to question 8.
- **Member 5:** nothing yet. This module needs their buttons, form fields, money cards and message components.
