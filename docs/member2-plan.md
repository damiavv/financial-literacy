# Member 2: accounts, salary, budgeting and pet shop

**Owner:** Member 2
**Status:** draft. Rules marked *(decided)* come from `CLAUDE.md`, `docs/changes.md` or Member 3's docs. Everything marked *(proposed)* still needs Member 2's approval.
**Read with:** `CLAUDE.md` (Game loop, Game state, Effects, Security), `docs/member3-interface.md` (loans, investments), `docs/member3-pet-rules.md` (what items must do) and `docs/member4-events.md` (event costs, draft).

All amounts are stored as whole sen (RM80 = 8000). Salary, prices and item effects go in one config file on the server, never in components or routes. The salary is RM1,000, a `TODO: placeholder` chosen by Member 1 to test in play.

---

## 1. Accounts

**Rules (decided)**

- Register, log in, log out and session timeout (2 hours without activity). No guest play.
- Two roles: player and admin. Players can open only their own games.
- Passwords are hashed with bcrypt, cost 10 or higher, asynchronously. Maximum 72 UTF-8 bytes, checked on client and server.
- At most 5 failed logins per 15 minutes for each account and IP address together. A successful login resets the count. Counts are kept in the server's memory.
- Every failed login shows the same message, whether or not the account exists.
- Sessions are stored in the database, in an httpOnly, Secure, SameSite cookie. Logging out ends the session on the server.
- Users can manage their own account.
- Passwords and hashes are never logged, returned or sent.

- Players log in with a username and password. Registration also asks for a real email address, used only for resetting a forgotten password.
- A player who forgets their password can ask for a reset link by email.
- Registering always creates a player. The server ignores any role sent by the client. The seed script creates the first admin, with the password from an environment variable.

**Forgotten password (steps proposed)**

1. The player enters their email. The server always answers "If this email is registered, we've sent a link", and takes about the same time either way.
2. If the account exists, the server emails a link with a long random token. Only a hash of the token is stored.
3. The link works once and expires after 30 minutes. Asking for a new link cancels the old one.
4. Setting a new password follows the normal password rules and ends all of that user's sessions.

- At most 3 requests per hour for each email address and for each IP address, so nobody can flood an inbox or use up the daily email limit.
- The link is built from the site address in an environment variable, never from the request.
- Emails are sent with Brevo (free plan: 300 a day). We have no domain name, so Brevo replaces our sender address with its own and emails may land in spam. Test early with Gmail and student addresses, and tell the player to check their spam folder.
- If the email service fails, the server logs the error without the address or the link.
- Changing the email or password on the account page asks for the current password first.

**Details (proposed)**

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
- The player sees where the money went, then returns to the pet home screen or opens the shop.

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

**Items (prices are Member 1's placeholders, effects are Member 3's)**

| Item | Price | Paid from | One normal item gives | Weekly drop it makes up for |
|---|---|---|---|---|
| Food | RM70 | Needs | +10 hunger (shown as "Fullness") | −10 |
| Soap | RM35 | Needs | +8 cleanliness | −8 |
| Toy or accessory | RM30 | Wants | +7 happiness | −7 |

**Limits on prices (decided)**

- 4 food and 4 soap, one of each per week, must cost at most 70% of the salary. This keeps needs affordable even when repayments take the full 30%.
- Leave some room for catch-up items after neglect, usually 2 food and 3 soap.
- A better item must cost more in proportion. Otherwise players can skip weeks for free.

With these prices, 4 food and 4 soap cost RM420, or RM665 with the usual catch-up items. Both are within the RM700 limit.

**Toys and accessories are used once (decided).** They raise happiness when bought, like food raises hunger, and are not kept or stored. The purchase stays in `transactions`.

## 5. Income and expense tracking

- Every salary, repayment, budget split and purchase is recorded in `transactions` with its reason. Member 1's update function writes these rows; this module only returns effects. Purchases also store the week.
- Member 3's monthly snapshot needs these figures from this module: salary received, repayment paid, spent on Needs, spent on Wants, added to Savings, and invested.
- The player can see a list of this month's income and spending (proposed).

## 6. API (proposed)

Every route validates its input on the server. Every game route also checks that the player owns the game.

| Method and path | What it does |
|---|---|
| `POST /api/auth/register` | Creates a player account |
| `POST /api/auth/login` | Logs in and starts a session |
| `POST /api/auth/logout` | Ends the session on the server |
| `POST /api/auth/forgot-password` | Sends a reset link if the email is registered. Always gives the same answer |
| `POST /api/auth/reset-password` | Sets a new password using the token from the link |
| `GET /api/account` | Shows the user's own account, never the password hash |
| `PUT /api/account` | Updates the user's own account |
| `DELETE /api/account` | Deletes the user's own account |
| `POST /api/games/:gameId/budget` | Confirms the split, with the fund if investing. Refused outside the `budget` step |
| `GET /api/games/:gameId/budget` | What the budget screen shows: the money to split, where it came from, and the funds. Refused outside the `budget` step |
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
| Registering an email that is already used, in any letter case | Rejected |
| Forgot password, with a registered or unregistered email | Same message; an email is sent only to the registered one |
| Reset link used twice, expired, or replaced by a newer one | Refused |
| Password reset | New password works, old one does not, and old sessions are refused |
| Too many reset requests | No more emails are sent |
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
| JavaScript or TypeScript, and which test tool? | JavaScript and Vitest |
| Where are owned toys and accessories stored? | Nowhere; they are used once |
| Where are failed logins counted? | In the server's memory. A restart clears the count |
| How is the first admin account created? | By the seed script, with the password from an environment variable |
| Who builds the route that starts the next month? | Member 1. This module supplies the salary and repayment rule |
| Who writes the `transactions` rows? | Member 1's update function |
| What are the salary and item prices? | Placeholders: salary RM1,000, food RM70, soap RM35, toy RM30 |
| Does unspent Needs and Wants money carry over? | Yes |
| How long before a session times out? | 2 hours without activity |
| Which email service sends the reset link? | Brevo, through its HTTPS API. Member 1 owns the account and the API key |
| Username or email? | Log in with a username. A real email address is also needed, for the reset link |

## 9. Still open

1. Do the placeholder salary and prices feel right in play? (Team)

## 10. What others need from this module

- **Member 1:** the start-of-month rule, to run when a new game or month starts.
- **Member 3:** the chosen fund and amount in the budget request, the week of each purchase, and prices within the limits in section 4.
- **Member 4:** the salary (RM1,000 placeholder, the same as the events draft uses). Leftover Needs and Wants money carries over.
- **Member 5:** nothing yet. This module needs their buttons, form fields, money cards and message components.

## 11. Progress

| Part | Status |
|---|---|
| Accounts, sessions, login limit, password reset and their screens | Built |
| Start-of-month rule (salary, then repayments) | Built; needs Member 1's next-month route and Member 3's `repayLoans` |
| Budget, pet shop, and income and spending, with their screens | Built, with Member 3's funds connected |
| Monthly commitments (section 12) | Proposed, not built |

**Where it is:** `server/src/routes/accounts.js`, `server/src/auth/`, `server/src/config/accounts.js`, `server/src/money/`, `server/src/routes/money.js`, `server/src/config/economy.js`, `client/src/screens/account/` and `client/src/screens/money/`.

**For every member with routes:** `requireUser` comes from `createAccounts` in `server/src/app.js`. It sets `req.user` to `{ id, username, role }`, or answers 401.

**For Member 1's next-month route:** in one transaction, load the game, call `startMonthEffects(state, { repayLoans })`, add the new month's record, move the month and step, then call `applyEffects` with `{ type: 'salary' }`. `server/test/start-month.test.js` has a working example. The rule refuses any step except `result`, so a double click cannot pay twice.

**To open investing (Member 3):** pass `finance` to `moneyRoutes` in `server/src/app.js`. It needs `investmentOptions` (a list of `{ key, name, risk }`), `minInvestmentSen`, and `buyInvestment(state, option, amountSen)`, which returns a `buy_investment` action. The fund choice then appears on the budget screen.

**For the pet home screen (Member 3):** link to `/games/:gameId/budget`, `/shop` and `/transactions`. Until then, `PendingHome` in `client/src/App.jsx` has temporary links; replace it with the real screen.

**For Member 3:** `repayLoans(state)` must return `repay_loan` actions. The state it receives already includes the new salary.

**Details to know**

- Session activity is saved at most once a minute, so a session can end up to a minute early.
- Production needs `APP_URL` (with `https://`), or the server will not start.
- Changing an email or password also cancels reset links and logs out other devices. Deleting an account asks for the password.

**Placeholders to confirm:** passwords need at least 8 characters, and usernames need 3 to 20 letters, numbers or underscores.

## 12. Monthly commitments (proposed)

**Status:** Member 2's idea, not a team decision yet. It adds a feature and changes a price, so it needs Member 1's decision before it is coded. Every number here is an example.

**The idea:** some money is already promised before the player spends on anything else. The tiger has its own monthly bills, so paying commitments is part of caring for it.

| Type | For the tiger | If paid | If not |
|---|---|---|---|
| Commitment: the same bill every month | Den rent, water bill | The home stays cosy and clean | Happiness or cleanliness drops |
| Need: the player chooses how much | Food, soap | Full and clean | Hungry and dirty |
| Want: optional | Toys, accessories | Happier | Happiness slowly drops |

**How it works in a month**

1. **Budget:** the screen shows this month's bills first, for example "Bills this month: RM100", so the player can put enough in Needs.
2. **Care:** the shop has a Bills section. Each bill can be paid once, in any of the four weeks, from Needs.
3. **End of week 4:** each unpaid bill affects the tiger once, with the reason shown. It happens before the health check.

| Bill | Amount | If unpaid | Reason shown |
|---|---|---|---|
| Den rent | RM60 | −15 happiness | "The den rent wasn't paid, so your tiger felt unsettled" |
| Water bill | RM40 | −15 cleanliness | "The water bill wasn't paid, so your tiger couldn't bathe" |

**Rules**

- Bills are paid from Needs, so there is no fifth balance.
- An unpaid bill is not carried over and never becomes debt, so a player with no money is never stuck.
- Making up for an unpaid bill must cost more than paying it. With these numbers it costs about RM64 in toys or RM66 in soap.
- **Lesson:** pay commitments first, then needs, then wants.

**The price problem:** basic needs may cost at most 70% of the salary (RM700). With today's prices, adding RM100 of bills fits a normal month but not one with catch-up items. Food at RM50 would fix it.

| | Food and soap | With bills | With bills and catch-up items |
|---|---|---|---|
| Food RM70 (now) | RM420 | RM520 | RM765, over the limit |
| Food RM50 (suggested) | RM340 | RM440 | RM645 |

**Questions**

1. **Member 1:** can this be added to version 1, with food at RM50? Can a paid bill be saved as a `purchase` with its own `item_key`, so the database does not change?
2. **Member 3:** can `care/end-week` apply the unpaid bills at the end of week 4? Are 15 points fair next to the weekly drops? **Answered by Member 3 (2027-01-01), if Member 1 approves bills:** yes to both. Unpaid bills are applied at the end of week 4, after the weekly drop and before the health check. Losing 15 points is about two weeks of normal drop. One condition: an unpaid water bill never takes cleanliness below 20, where the weekly drop also stops. Member 3 suggests building bills only after a full month can be played from start to finish.
3. **Member 5:** is there room for a Bills section in the shop's style?
