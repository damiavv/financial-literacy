# Member 3: pet home screen

**Owner:** Member 3
**Status:** built in `client/src/screens/PetHome.jsx`, with tests in `client/src/test/pet-home.test.jsx`. To see it with sample data, run `npm --prefix client run dev:sample` and open the Month 6 game. Approved by Member 3. Member 1 settled the two open points and changed Care to four weeks (2026-12-29); see section 8.
**Read with:** `docs/member3-pet-rules.md` (stats and states) and `docs/member3-interface.md` (finance rules).

This is the main screen of the game. The player returns to it between the steps of every month. It must answer three questions at a glance:

1. How is my tiger?
2. How is my money?
3. What do I do next?

All wording below is an English placeholder, because the game's language is still undecided. The visual style is Member 5's.

---

## 1. What it shows

| Part | Content |
|---|---|
| Top bar | Current month (for example "Month 4"), the step of the month, the week during Care (for example "Week 2 of 4"), and the menu |
| Tiger | The current state: healthy, hungry, dirty, sick or happy. The largest item on the screen |
| Problems | Every current problem with an icon, text and what helps, for example "Hungry: buy food". Hidden when there are none |
| Stat bars | Fullness, cleanliness, happiness and health, each with an icon, its name and its number |
| Money | Needs, Wants and Savings. Also unallocated money, if there is any |
| Savings goal | A progress bar, for example "RM600 of RM2,000". If no goal is set: "No goal yet", with a link to set one during the budget step. After reaching a goal: "Goal reached!", with a link to set a new one |
| Loans | Shown only if the player has a loan: total owed and the next repayment |
| Main button | One large button for the next step (section 3) |
| Links | Finance, Dashboard |

**Players see "Fullness", not "Hunger"**, because 100 means full and "Hunger 100" would read as very hungry. Only the label changes. The stat is still called `hunger` in the game state, the code and the effects.

## 2. Layout

**All sizes:** the main button stays visible at the bottom of the screen.

**Phone:** one column.

```
+--------------------------------+
| Month 4 - Care week 2/4   Menu |
+--------------------------------+
|                                |
|            (tiger)             |
|                                |
|  ! Hungry: buy food            |
+--------------------------------+
| Fullness      [###-------]  30 |
| Cleanliness   [#######---]  70 |
| Happiness     [######----]  60 |
| Health        [########--]  80 |
+--------------------------------+
| Needs RM400     Wants RM150    |
| Savings RM600                  |
| Goal [###-------] RM600/2,000  |
| Loan RM88, next RM29.33        |
+--------------------------------+
| Finance        Dashboard       |
+--------------------------------+
| [ Open shop ]  [ Next week ]   |
+--------------------------------+
```

**Tablet and desktop:** two columns. The tiger and its problems are on the left. The stats and money are on the right.

## 3. The main button

The button follows the step of the month, so the player always knows what to do next.

| Step | Main button | Goes to |
|---|---|---|
| Budget | "Plan your budget" | Budget screen (Member 2) |
| Care | "Open shop", with a second button "Next week" ("Finish care" in week 4) | Pet shop (Member 2) |
| Event | "See what happens this month" | Life event (Member 4) |
| Result | "See this month's results" | Result screen (Member 4) |
| End of every 12th month | "See your yearly report" | Yearly report, then "Keep playing" or "Finish game" (Member 5) |
| Game finished | "See your final report" | Game-over screen, then the report (Member 5) |

**Next week** ends the current week: fullness, cleanliness and happiness each drop a little, then the health check runs. In week 4 the button says **Finish care**, and it also ends the Care step. Neither can be undone. If the pet is hungry or dirty, Finish care asks first: "Your tiger is still hungry. Finish care anyway?" The player can still continue.

## 4. Feedback

- When the player returns from the shop, the tiger reacts and the bars move to their new values.
- Each change is shown with its reason, for example "+30 fullness: you bought food" or "−RM100 Needs".
- At the end of a week, a short message explains the changes: "A week went by: −10 fullness." If the pet is hungry or dirty, it also explains the extra happiness lost: "Your tiger is too hungry to play: −5 happiness."
- **For Member 2's shop and budget:** to show what changed, send the player back with `navigate('/games/' + gameId, { state: { changes, reaction } })`. `changes` is `[{ target, change, reason }]`, and `reaction` is `eat`, `wash` or `cheer` (optional). It is shown once.
- The player can also click the tiger to pet it. It cheers, and nothing else changes.
- Messages are supportive and never blame the player (design rule 4).

## 5. Data it needs

The screen only displays what the server sends. It never calculates money or stats.

| Data | From |
|---|---|
| Month, step of the month, stats, money balances | Game load API (Member 1) |
| Pet state and list of problems | `getPetState`, included in the game load response |
| Goal progress, loans and next repayment | `GET /api/games/:gameId/finance` (Member 3) |
| Ending a week | `POST /api/games/:gameId/care/end-week` (Member 3, built in `server/src/pet/end-week.js`). Send `{ week }`, the week being ended; it returns `{ game, statChanges: [{ target, change, reason }] }`. Applies the weekly drop, runs `checkHealth`, and moves to the next week. After week 4 it picks and saves the event and moves to the Event step instead. Refused outside the Care step, or if the week is not the current one |

## 6. When something goes wrong

| Situation | What the player sees |
|---|---|
| Loading, or the server is waking up (up to a minute on Render) | A loading message, for example "Waking up your tiger..." |
| The request fails | A friendly message and a "Try again" button. Nothing is lost, because progress is saved on the server |
| Logged out or session expired | The login screen, then back to this screen |
| The game does not exist or belongs to someone else | "We couldn't find this game", with a link to the main menu |
| "Next week" or "Finish care" is clicked twice | The button is disabled after the first click, and the server refuses a repeat |

## 7. Accessibility

- Every bar shows a number and a name, never colour alone.
- The tiger has alt text for its state, for example "Your tiger looks hungry".
- Everything works with a keyboard, with a visible focus outline.
- Changes such as "+30 fullness" are announced to screen readers.
- Animations are reduced when the player's device asks for reduced motion.

## 8. What others need to do

**Decided by Damia (Member 1)**

1. **The current step and week are stored on the game**, and only the server moves them. See "Steps" in `CLAUDE.md`.
2. **Member 4 builds the end-of-month result screen**, using Member 5's components.

**Requests**

- **Member 1:** include the pet state and problems in the game load response.
- **Member 2:** return the player to this screen after the budget and after the shop.
- **Member 4:** return the player to the result screen after the event.
- **Member 5:** provide the tiger art and animations, stat bar, money card, progress bar, buttons and message components.

## 9. Tests

- Each step shows the correct main button.
- All five pet states and several problems at once display correctly.
- With no goal, no loan and RM0 balances, the screen still looks right.
- "Next week" and "Finish care" each apply the drop and the health check once. Both are refused outside the Care step and for another player's game.
