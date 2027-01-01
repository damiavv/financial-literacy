# Pawket

Pawket (paw + pocket) is a web-based virtual pet game that teaches budgeting, saving and everyday financial decisions. You look after a tiger by looking after its money: **your pet's wellbeing depends on how well you budget, save and handle surprise expenses.**

Made for the SSE3308 group project. All money in the game is pretend, and the game never asks for real financial details.

![The Pawket main menu, with the tiger in an armchair](docs/images/main-menu.png)

## How the game works

Each round is one month:

1. **Salary:** you receive your monthly pay, and any loan repayment is taken out.
2. **Budget:** you split the money between Needs, Wants, Savings and, if you like, Investments.
3. **Care:** for four weeks, you buy food, soap and treats. Your tiger gets a little hungrier, dirtier and less happy every week.
4. **Life event:** something unexpected happens, and you choose one of three ways to handle it.
5. **Result:** you see what changed, why, and a short money tip.

After every 12 months you get a yearly report, then choose to keep playing or finish.

Saving everything leaves your tiger hungry, and spending everything leaves you with nothing for the vet. The tiger never dies, and you can always recover from a mistake.

![The dashboard, with savings and spending charts](docs/images/dashboard.png)

*Screenshots use sample data.*

## Progress

The project is still being built. Last updated: 1 January 2027.

| Part | Status |
|---|---|
| Database: 13 related tables, migrations and starting data | Built |
| Update function: saves money and pet changes safely, with a reason for each | Built |
| Creating, listing, loading, finishing and deleting games | Built |
| Life events: 20 events, random picking and admin management | Built, with an admin screen |
| Event and result screens | Built and connected to the server; "Next month" waits for the `next-month` route |
| Dashboard, report and game-over screens | Built on sample data; not connected to the server yet |
| Registration, login, sessions and password reset | Built; no real reset email sent yet, which needs the Brevo key |
| Monthly salary | Rule built; used once the next-month route exists |
| Budget, pet shop, and income and spending | Built, with investing in the budget |
| Pet rules: weekly care, health check and pet states | Built on the server |
| Savings goals, loans and investments | Built, with the finance screen; investments change value once the next-month route exists |
| Pet home screen | Built and connected to the server |
| Online version | Not deployed yet |

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.12 or newer. From the main folder:

```
npm run setup
npm run db:migrate
npm run db:seed
```

`db:seed` adds the 20 life events and then the first admin. Without the admin settings below, it still adds the events, then stops with a message about them.

Then start the server and the client in two terminals:

```
npm run dev:server
npm run dev:client
```

Open the address shown by the second command, usually `http://localhost:5173`.

**To see the screens now, before login is ready,** run this instead. It uses sample data and needs no server or database:

```
npm --prefix client run dev:sample
```

### Settings

Development works without any settings and uses a local SQLite file. To change something, copy `server/.env.example` to `server/.env` and fill it in. Never commit `server/.env`.

| Setting | What it is for |
|---|---|
| `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | The first admin, created by `npm run db:seed` |
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | The online database. Required in production |
| `APP_URL` | The address players use, for reset links. Required in production, with `https://` |
| `BREVO_API_KEY`, `EMAIL_FROM` | Password reset emails. Without them, development prints the link in the server window instead |
| `NODE_ENV`, `PORT`, `TRUST_PROXY_HOPS` | Server options, explained in the example file |

### Tests

```
npm test
```

This runs the server tests, then the client tests.

## Built with

| Part | Tools |
|---|---|
| Client | React, Tailwind CSS, React Router, Recharts, Vite |
| Server | Node.js, Express |
| Database | Drizzle ORM, with SQLite in development and Turso in production |
| Security | bcrypt, Helmet |
| Tests | Vitest, Supertest, Testing Library |
| Hosting (planned) | Render, with Brevo for email |

## How it fits together

The server runs all the game rules. The client only shows results and sends the player's choices, so money and pet stats cannot be changed from the browser.

- [Architecture](docs/architecture.md): system diagram, how a choice is handled, and where the code is
- [Database](docs/database.md): table diagram and the reason for each table
- [Update function](docs/update-function.md): how every money and pet change is saved

## Security

**In place**

- Passwords are hashed with bcrypt and never logged or returned.
- Sessions are stored in the database, with a secure cookie and a timeout after 2 hours without activity.
- After 5 failed logins in 15 minutes, that account is blocked from that address for a while.
- Password reset links work once and expire after 30 minutes.
- The server checks that a game belongs to the player, and gives the same answer for someone else's game as for one that does not exist.
- Only admins can manage life events.
- All database queries go through Drizzle with bound values, which prevents SQL injection.
- React shows all text as plain text, which prevents script injection (XSS).
- Helmet sets security headers, and large requests are refused.
- Error messages never include private details.

## Who does what

| Member | Area |
|---|---|
| Member 1 (Damia) | Project lead, database, server core and integration |
| Member 2 | Accounts, salary, budgeting and pet shop |
| Member 3 | Savings, loans, investments, pet rules and pet home screen |
| Member 4 | Life events, decisions and event management |
| Member 5 | Interface design, tiger artwork, dashboard and reports |

Working on the project? Read [CLAUDE.md](CLAUDE.md) for the game design and team rules, and [docs/changes.md](docs/changes.md) for the latest decisions.
