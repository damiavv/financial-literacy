# Member 5: UI, art and presentation screens

**Owner:** Member 5
**Status:** draft, not merged. The screens run on sample data until the API exists.
**Read with:** `CLAUDE.md`, `docs/member3-interface.md` (section 8) and `docs/member3-pet-home.md`.

## 1. Run it

Needs a current Node.js (built with Node 24). From the `client` folder:

| Command | What it does |
|---|---|
| `npm install` | Installs everything |
| `npm run dev:sample` | Runs the screens on made-up data, with no server. Refreshing resets it |
| `npm run dev` | Runs against the real API at `http://localhost:3000` (`TODO: placeholder` port, in `vite.config.js`) |
| `npm test` | Runs the tests |
| `npm run build` | Builds into `client/dist`, for Express to serve |

## 2. What is built

| Screen | Path |
|---|---|
| Main menu | `/` |
| Instructions | `/how-to-play` |
| Dashboard and charts | `/games/:gameId/dashboard` |
| Yearly report, with "Keep playing" or "Finish game" | `/games/:gameId/reports/yearly` |
| Game over | `/games/:gameId/game-over` |
| Final report | `/games/:gameId/reports/final` |
| Style guide, for teammates | `/style-guide` |

Every screen in `client/src/App.jsx` is now the real one; there are no placeholder pages left.

## 3. Shared components

Import from `client/src/components/ui.jsx`. Open `/style-guide` to see most of them working.

`Button`, `Card`, `StatBar`, `MoneyCard`, `ProgressBar`, `Message`, `ChangeList`, `ConfirmDialog`, `Loading`, `LoadError`

- **Money** is passed in sen. The components format it as RM.
- **`ChangeList`** takes the server's number changes, `[{ target, change, reason }]`, and is meant for the result screen and shop feedback.
- **Colours and fonts** are named in `client/src/index.css`. Use names such as `bg-paper` and `text-ink`, not raw colours.

**Tiger:** `<Tiger state="hungry" reaction="eat" reactionKey={n} />`

- `state` is `healthy`, `happy`, `hungry`, `dirty` or `sick`, from Member 3's `getPetState`.
- `reaction` (`eat`, `wash` or `cheer`) plays once. Change `reactionKey` to play it again.
- The art is original SVG in a chunky, hand-drawn style: one round, head-heavy body, wobbly ink outlines and flat colours. Its own features are leaf-shaped stripes, a curled tail and a green pocket pouch with a paw clasp (paw + pocket). It was inspired by the general look of cosy hand-drawn pet games, and it does not copy any existing character or artwork. The tiger's name is still open.

**Room:** `<RoomScene />` from `client/src/components/RoomScene.jsx` draws the tiger's cosy room: a window, string lights, a bookshelf with a savings jar, an armchair, a rug and a candle. Place the tiger with the exported `SEAT` position, as `MainMenu.jsx` does. It is decorative, so it is hidden from screen readers.

## 4. API these screens need

Money is whole sen. Errors are `{ "error": "message for the player" }`. Only 4xx messages are shown to players. A working example of every response is in `client/src/sample/server.js`.

| Route | Owner | Status |
|---|---|---|
| `GET /api/games` → `{ games: [game] }` | Member 1 | Proposed |
| `POST /api/games` → `game` | Member 1 | Proposed |
| `GET /api/games/:gameId` → `game` | Member 1 | Proposed |
| `POST /api/games/:gameId/next-month` → `game` | Member 1 | Proposed |
| `POST /api/games/:gameId/finish` → `game` | Member 1 | Proposed |
| `GET /api/games/:gameId/finance` | Member 3 | Route decided; field names proposed |
| `GET /api/games/:gameId/finance/history` → `{ records }` | Member 3 | Route decided; field names proposed |
| `GET /api/games/:gameId/reports/yearly` and `/reports/final` | Member 5 | Built by Member 1 in `server/src/routes/reports.js` |

`game` is `{ id, month, step, yearlyReportDue, stats, petState }`.

**Requests**

- **Member 1:** store `unallocated` in each monthly record. Reports must count money that is not budgeted yet, and the snapshot does not include it.
- **Member 3:** confirm that "added to Savings" leaves out money moved on into an investment. The "Where your money went" chart would otherwise count it twice.

## 5. Player evaluation

Proposed by Member 5 and approved by Member 1. It is a plain function in `server/src/reports/evaluation.js`, with `report.js` beside it, because the client never calculates results in the real game. Sample mode uses the same files. The numbers are in `server/src/config/reports.js`; the one-salary targets are placeholders to adjust after testing in play.

| Part | Points | Full marks |
|---|---|---|
| Tiger health | 20 | Average health of 100 |
| Tiger happiness | 20 | Average happiness of 100 |
| Savings cushion | 20 | Savings of at least one month's salary |
| Low debt | 20 | No debt. No points once debt reaches one month's salary |
| Growth | 20 | Net worth grew by one month's salary per 12 months |

Levels: 85 Thriving, 70 Steady, 50 Growing, below 50 Finding your feet.

Someone who only saves and lets the tiger's stats fall to 0 scores 60 at most. So does someone who keeps the tiger perfect but has no savings or growth. Neither extreme wins (design rule 1).

## 6. Accessibility

Keyboard use with a visible focus outline, a skip link, alt text for every tiger state, a table version of every chart, reduced motion, and no information by colour alone. The chart colours were checked for colour-blind separation and contrast.
