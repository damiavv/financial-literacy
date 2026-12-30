# CLAUDE.md

Shared source of truth for this project. Every teammate's Claude Code reads this file at the start of a session. Later changes are recorded in [docs/changes.md](docs/changes.md), and its newest entry wins over this file. If code, chat or assumptions conflict with these two files, stop and ask.

## Project

- **Name:** Pawket (paw + pocket), for both the game title and the website
- **Pet:** a tiger, in an original design
- **What it is:** a web-based virtual pet simulation game that teaches budgeting, saving and financial decision-making.
- **Pitch:** your pet's wellbeing depends on how well you budget, save and handle surprise expenses.
- **Course:** SSE3308 group project. We aim for the "Excellent" level (85% or more) on every criterion. See [Assessment rubric](#assessment-rubric).
- **Inspiration:** the virtual pet game Pou, for the pet-care genre only. Our pet, art, names, sounds and UI must be original. Never copy Pou's character or assets.

## Core idea

The pet reflects the player's **whole financial health**, not only how much they save.

| Money habit | Effect on pet |
|---|---|
| Pays for needs | Fed and clean |
| Skips needs to save more | Hungry and dirty |
| Spends a little on wants | Happy |
| Overspends on wants | Happy briefly, then cannot afford needs |
| Has an emergency fund | Recovers quickly when sick |
| Has no savings | Must borrow, or stays sick longer |
| Invests money they can afford to lock away | No instant effect; may gain or lose money later |
| Reaches a savings goal | Earns a reward |

### Design rules

1. Saving everything must not be a winning strategy. Neither is spending everything.
2. The pet never dies. Players can always recover from mistakes. The game-over screen means the game has finished, not that the pet died.
3. Every consequence has a visible reason, so the player knows which choice caused it.
4. Teach through play. Tips are 1-2 short sentences, supportive, never shaming.
5. All money is in-game money, shown in RM. Never ask for real income, savings or bank details.

## Game loop

One round is one in-game month:

1. **Salary:** the monthly salary is added to the unallocated balance, then any loan repayment is taken out of it. The server does both once per month, in one transaction, so refreshing the page cannot repeat them.
2. **Budget:** player splits everything left in unallocated between Needs, Wants, Savings and, optionally, Investments. Money for Investments goes into Savings first, then buys the holding in the same transaction. Unallocated must be 0 before the player can continue. Unspent Needs and Wants money carries over to the next month.
3. **Care:** four in-game weeks. Each week the player can buy food, soap and other items, then moves to the next week. At the end of every week, hunger, cleanliness and happiness each drop a little, and normal care makes up for the drop. The health check runs right after the drop, every week; a hungry or dirty pet also loses extra happiness. Stats carry on from month to month and are never reset. After week 4 the server picks the life event.
4. **Life event:** one random event appears with three choices. Bonus money goes into unallocated and is budgeted the next month.
5. **Result:** pet stats and money update; show what changed, why, and a short tip. Leaving this screen starts the next month.

**Steps:** the game stores its current step (`budget`, `care`, `event`, `result` or `finished`) and the current week of Care (1-4). Only the server moves them, in the same transaction as that step's work, so refreshing or clicking twice cannot repeat anything. The chosen event is saved when Care ends, so refreshing cannot change it.

| When | What the server does, in one transaction |
|---|---|
| Month starts | Adds the salary, takes loan repayments, moves to `budget` |
| Player confirms the budget | Applies the split, moves to `care`, week 1 |
| Player ends a week | Applies the weekly drop, runs the health check, and moves to the next week. After week 4, picks and saves the event and moves to `event` instead |
| Player makes an event choice | Applies the consequences, updates investment values, saves the monthly snapshot, moves to `result` |
| Player leaves the result screen | Starts the next month. After every 12th month, the player first sees the yearly report and chooses: "Keep playing" starts the next month, "Finish game" moves to `finished` |

**Game length:** the game is continuous. After every 12 months the player gets a yearly financial report and evaluation, then chooses "Keep playing" or "Finish game". Finishing shows the game-over screen, then the final financial report and player evaluation. Reports count any money still unallocated.

### Example event

The pet falls sick and the vet costs RM80.

- **Enough savings:** pay, and the pet recovers quickly.
- **Not enough savings:** borrow and repay extra over later months, or wait and recover slowly.
- **Lesson:** an emergency fund makes surprises easier to handle.

## Experience

- The tiger is animated in every state (healthy, hungry, dirty, sick, happy) and reacts to the player's actions.
- Every choice gets immediate visual feedback: stat bars move, money changes are shown (for example "-RM80 savings"), and the reason is shown with them.
- Clear transitions between the phases of a month.
- Responsive layout for phone, tablet and desktop, with consistent navigation.
- Accessibility basics: keyboard use, readable contrast, alt text, and information never shown by colour alone.

## Architecture

- **The server is the authority.** The API calculates and validates salary, budgets, purchases, loans, investments, events and pet stats. The frontend only displays results and sends player choices. It never calculates money or stats itself.
- One Express server serves both the React build and the `/api` REST endpoints, as a single Render web service on one domain.
- Game rules live in plain server functions, separate from route handlers, so they can be tested.

## Game state

Stored in the database and owned by the server. Do not rename or restructure it without telling the whole team.

- **Pet stats (0-100):** hunger (100 = full), cleanliness, happiness, health
- **Money:** unallocated balance, needs balance, wants balance, savings, investments, debt
  - **Unallocated:** money received but not yet budgeted (salary and event bonuses).
  - **Unallocated, Needs, Wants and Savings:** one number each, never below 0. Any change that would cause this is rejected, and the player is told why.
  - **Investments:** a list. Each has an id, option, amount invested, current value, month started, status (active/sold), month sold and sale value.
  - **Debt:** a list of loans. Each has an id, amount borrowed, amount owed, monthly repayment, month taken, reason and status (active/paid).
- **Progress:** current month, current step, current week of Care, this month's event, savings goals (a list; each has a target amount, month set and month reached, which is empty until it is reached; at most one unreached goal at a time), event history, monthly history (for charts and the report)

**Money format:** store every amount as whole sen (RM80 = 8000) to avoid rounding errors, and display it as RM.

**Totals:** calculate total investments and total debt from the active records. Never store them separately.

### Effects

Modules return a list of effects and never edit another module's values directly. There are two kinds:

- **Number change:** target, change, reason. Example: `savings`, `-8000`, "Paid the vet from savings".
- **Record action:** action, details, reason. It changes both the record and the money, so never add a separate number change for the same money.

| Record action | What it does |
|---|---|
| Take loan | Adds the loan and puts the borrowed amount into Needs |
| Repay loan | Monthly repayment: taken from unallocated before budgeting, and reduces the amount owed |
| Buy investment | Deducts from Savings and creates the holding |
| Sell investment | Marks the holding as sold and puts its current value into Savings |
| Update investment value | Changes a holding's current value. Server only, once per month for each active holding; clients cannot send it |
| Reach goal | Records the month and gives the reward, once per goal. Triggered automatically by the update function |

One shared server-side update function validates the whole list, then applies all of it or none of it in one database transaction. It keeps pet stats between 0 and 100. It also writes the `transactions` rows, so the money and its history always match; modules never write them. After every update it checks the savings goal, and triggers "reach goal" when savings meet the target. A goal stays reached even if savings later drop.

### Preventing stuck players

- Every life event has at least one choice that costs no money and is always available. It still has a fair consequence, such as slower recovery or lower happiness, and the player must be able to recover from it. Loans are only an extra option.
- Loans are limited so that total monthly repayments always leave enough salary for basic needs. The limit is 30% of the monthly salary, so a month of basic needs must cost at most 70% of it.

## Database

Accessed only through Drizzle ORM (`drizzle-orm/libsql` with `@libsql/client`). Migrations use Drizzle Kit with the `turso` dialect.

- **Development:** a local SQLite file.
- **Production:** Turso, an online database that works like SQLite.
- Environment variables choose which database to use. The code is the same for both.
- Only Member 1 changes the schema. Others ask Member 1 for changes.

Tables, with relationships (approved design: [docs/database.md](docs/database.md)):

- `users` (role: player or admin)
- `sessions` → users
- `password_reset_tokens` → users
- `games` → users (includes unallocated, savings, and the current month, step and week)
- `savings_goals` → games (one row per goal)
- `monthly_records` → games (one row per month, holding the monthly snapshot used by the charts and the report)
- `transactions` → games, monthly_records (includes the week, for Care purchases)
- `stat_changes` → games, monthly_records (every pet stat change, with its reason)
- `loans` → games (one row per loan)
- `investments` → games (one row per investment)
- `events`, `event_choices` → events
- `event_history` → games, events, event_choices

Full CRUD: admins on events and choices; players create, read and delete their own games and update them by playing; users register and manage their own account. Member 1 keeps the schema file, the seed script and the database diagram. Put the full schema notes and the diagram in `docs/`.

## Security

- Registration and login are required. There is no guest play.
- Roles: player and admin. Players can access only their own games; the server checks ownership on every request.
- Passwords are hashed with bcrypt, cost factor 10 or higher. Never lower the cost to save CPU time. Test login speed on Render and report the result. If it is slow, do not lower the cost.
- Hash and compare passwords asynchronously, so a login never blocks the server.
- Passwords are limited to 72 bytes (UTF-8 bytes, not characters), because bcrypt ignores anything longer. Reject longer passwords on both client and server.
- **Login rate limit (Member 2):** at most 5 failed attempts per 15 minutes for each combination of account and IP address. A successful login resets the count. Counts are kept in the server's memory, so a restart clears them.
- Players log in with a username and password. Registration also asks for a real email address, used only to reset a forgotten password.
- **Forgotten password:** the player enters their email and gets a link to set a new password. The page always shows the same message, so it never reveals whether an email is registered. Details in `docs/member2-plan.md`.
- Emails are private: never log them, show them to other users or put them in a public response, and never commit real ones, including in seed data and tests.
- Send email through Brevo's HTTPS API, not SMTP: Render's free plan blocks SMTP ports. Member 1 owns the Brevo account. The API key is a secret.
- Registering always creates a player. The seed script creates the first admin, with the password taken from an environment variable.
- Failed logins always show the same generic message, so the response never reveals whether an account exists.
- Behind Render's proxy, set Express `trust proxy` to the number of proxy hops (commonly 1 on Render), never `true`. After deploying, check that `req.ip` shows the real client IP.
- Never log, return or send passwords or hashes, including in error messages and API responses.
- Validate input on both client and server. The server's validation is the one that counts.
- Use Drizzle's parameterised queries. Never build SQL from user input. Any raw SQL must use bound parameters.
- Prevent XSS: let React escape output, never render untrusted HTML, and treat admin-written event text as untrusted.
- Sessions are stored in the database, so they survive Render restarts. They use an httpOnly, Secure, SameSite cookie, with a timeout after 2 hours without activity and a logout that ends the session on the server.
- Secrets, including the Turso auth token, live only in `.env` locally and in Render's environment settings. Never commit them.
- Required tests: registration, login with the correct password, login with a wrong password, and the rate limit.

## Version 1 scope

**Build:**
- Registration, login, logout and session timeout, with player and admin roles
- One animated tiger pet with visible states: healthy, hungry, dirty, sick, happy
- Main menu, instructions, pet home screen and game-over screen
- Monthly salary, budget screen, and income and expense tracking
- Pet care and a small item shop
- Savings with one goal at a time, simple investment options, loans and repayment
- 20 life events, each with three choices, consequences and a short lesson
- Admin screen to create, read, update and delete life events
- Dashboard, progress charts, yearly and final financial reports, and player evaluation
- README, architecture diagram, database diagram and demo plan

**Do not build yet:** mini-games, savings interest, pet evolution, multiple pets, leaderboards, multiplayer, real-money features, AI chat.

## Team roles

Ask the user which member they are if it is unclear. Stay inside that member's area. If a task needs changes in someone else's area, say so before editing.

### Member 1 (Damia) - Project leader, database, server core and integration
- Coordinate the project and monitor progress
- Database design: tables, relationships, the Drizzle schema file and the seed script
- Express setup
- Own the shared game state and the server-side update function
- Route that starts the next month when the player leaves the result screen
- Game save and load API
- Integrate all modules, run integration tests and test the complete game

### Member 2 - Accounts, salary, budgeting and pet shop
- Registration, login, logout and sessions, including the login rate limit
- Monthly salary, and income and expense tracking
- Start of month: salary into unallocated and loan repayment out of it (using Member 3's repayment rule), once per month on the server
- Budgeting: split all unallocated money between Needs, Wants, Savings and Investments; the player cannot continue until unallocated is 0
- Pet shop: food and soap (needs), toys and accessories (wants)

### Member 3 - Finance and pet core
- Savings, emergency fund and savings goal
- Simple investment options with different risk levels
- Loans, repayments and outstanding debt
- Finance API
- Financial progress calculations, providing the figures for the dashboard and report
- Pet stat rules and pet states (healthy, hungry, dirty, sick, happy)
- Pet home screen

### Member 4 - Life events, decisions and admin
- 20 life events (pet emergencies, player expenses, temptations and bonuses), each with three choices
- Random event selection. An event does not repeat until the player has had every available event in that game; then all of them can appear again
- The consequences of each choice, with a short financial lesson
- Every event, including those admins create or edit, has at least one choice that costs no money and is always available, with a fair consequence the player can recover from. Loans are only an extra option
- Bonus money from events goes into unallocated
- End-of-month result screen: what changed, why, and the lesson, using Member 5's components
- Events API
- Admin event management (create, read, update, delete)

### Member 5 - UI/UX, art and presentation screens
- UI theme and shared components
- Original tiger artwork and animations for every pet state; must not resemble an existing tiger character, mascot or bank logo
- Responsive design and accessibility
- Main menu, instructions and game-over screen
- Dashboard and financial progress charts
- Yearly and final financial report and player evaluation screens, with the "Keep playing" or "Finish game" choice

### Rules for every member
- Member 1 makes the final call on team decisions. Once one is recorded, it does not wait for other members to agree.
- Only Member 1 changes the database schema. Others request changes through Member 1.
- Each member writes the queries, validation, error handling, tests and documentation for their own module.

### Shared boundaries
- **Database:** Member 1 owns the schema, migrations and seed script. Each member writes the queries for their own module.
- **Game state:** Member 1 owns the game state and the update function. Other modules return a list of [effects](#effects) and never edit another module's values.
- **Pet:** Member 3 decides which state applies; Member 5 draws and animates it.
- **Money:** Member 2 handles salary and spending; Member 3 handles savings, investments and debt.
- **Events:** Member 4 writes the event data and returns each choice's list of [effects](#effects); Member 1's seed script loads the events into the database.
- **Screens:** Members 2-4 build their own screens using Member 5's components.

## Tech stack

| Part | Tool |
|---|---|
| Language | JavaScript, in the frontend and backend |
| Frontend | React + Tailwind CSS |
| Backend | Node.js + Express REST API |
| Database | Drizzle ORM + `@libsql/client`: a local SQLite file for development, Turso in production |
| Auth | bcrypt (cost 10 or higher), sessions stored in the database |
| Charts | Recharts |
| Email | Brevo HTTPS API (free plan), for password reset links only |
| Tests | Vitest |
| Hosting | Render free web service, serving the React frontend and Express API together |

### Hosting notes (Render free plan)
- Local files are lost on every restart, redeploy and spin-down. Never store data, sessions or uploads on the server's disk. Everything persistent goes in Turso.
- The service spins down after 15 minutes without traffic and can take up to a minute to wake. Open the site before a demo to wake it.
- Check the current Drizzle, Turso and Render docs before setup. Drizzle's newest Turso guide uses a beta driver; we use the stable `@libsql/client` route.

### Commands

Run these from the main folder. Needs Node 22.12 or newer.

| Task | Command |
|---|---|
| Install everything | `npm run setup` |
| Create or update the database | `npm run db:migrate` |
| Run the server (port 3000) | `npm run dev:server` |
| Run the client, in a second terminal | `npm run dev:client` |
| Run all tests | `npm test` |
| Render build command | `npm run build` |
| Render start command (also updates the database) | `npm start` |
| Create a migration after a schema change (Member 1) | `npm --prefix server run db:generate` |

- Development needs no settings: without a `server/.env` file, the server uses a local SQLite file. To change a setting, copy `server/.env.example` to `server/.env`.
- Render needs `NODE_ENV=production`, `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`. Its health check path is `/api/health`.
- Add each module's routes in `server/src/app.js`. For a problem the player should see, throw `AppError` from `server/src/middleware/errors.js`.

## Code guidelines

- Keep game rules in plain server functions, separate from routes and UI components.
- Keep prices and balance values in config files, not hard-coded in components or routes.
- The 20 life events live in a seed data file, which the seed script loads into the database. After that, admins edit them in the database.
- Handle errors consistently: the API returns clear error responses, and the UI shows friendly messages instead of crashing.
- Test the money rules, pet-stat rules, login and access control.
- Never commit API keys, passwords, tokens, `.env` files or local SQLite database files.

## Assessment rubric

SSE3308 group project, 100 marks. Full rubric: [docs/rubric.png](docs/rubric.png). Excellent is 85% or more.

| # | Criterion | Marks | Excellent | What we must show |
|---|---|---|---|---|
| 1 | Immersive & Interactive Experience | 20 | 18-20 | Engaging game loop, meaningful choices, tiger animations, immediate visual feedback |
| 2 | Frontend Development & UI/UX | 15 | 13-15 | Responsive, user-friendly layout, clear navigation, usability and accessibility |
| 3 | Backend Development & Server-side Logic | 15 | 13-15 | Express REST API with all game logic, validation and client-server communication |
| 4 | Database Design & Integration | 15 | 13-15 | Related tables in Turso and SQLite, Drizzle schema and migrations, full CRUD |
| 5 | Web Application Security Methods | 15 | 13-15 | Authentication, roles, hashed passwords, input validation, SQL injection and XSS prevention, secure sessions |
| 6 | System Functionality & Integration | 10 | 9-10 | Every major feature works end to end across frontend, backend and database |
| 7 | Code Quality & Testing | 5 | 5 | Well-organised code, error handling, tests |
| 8 | Documentation & Project Demonstration | 5 | 5 | README, architecture and database diagrams, a confident demo |

## Open decisions

Do not choose these silently. If a task depends on one, check [docs/changes.md](docs/changes.md) for an answer first. If there is none, ask the user, then record the answer there.

- [ ] Visual theme, art style and the tiger's look, name and personality
- [ ] Target age group
- [ ] Language: English, Malay or both
- [ ] Balance values: placeholders to test in play are salary RM1,000, food RM70, soap RM35 and toy RM30. Stat changes have placeholder values in `docs/member3-pet-rules.md`; borrowing cost and loan limit are decided in `docs/member3-interface.md`
- [x] Game length: continuous, with a yearly report every 12 months. See [Game loop](#game-loop)
- [x] Investment options, returns and risks: see `docs/member3-interface.md`
- [ ] How the final player evaluation is scored. Decided so far: it must count the pet's happiness and health
- [ ] Who owns the Render and Turso accounts, the deployment and its secrets
- [x] Login: username and password, with a reset link sent to the player's email. See [Security](#security)
- [x] Email service: Brevo, with Member 1 as the account owner
- [ ] Names of the people in roles 2-5

## Instructions for Claude Code

### Avoid guessing
- Read this file, `docs/changes.md` and the relevant existing code before making changes.
- Do not invent features, requirements, financial facts or team decisions. If something is missing, ask.
- Describe a feature as existing only after checking the code.
- Do not mark a requirement as done unless you have checked it in the code.
- Temporary values are fine when needed to proceed. Mark them `TODO: placeholder` and tell the user.
- If a request conflicts with this file or `docs/changes.md`, point it out and ask which one is right.

### Check against the rubric
Before finishing any feature, check it against the [Assessment rubric](#assessment-rubric) and tell the user what is still missing for the Excellent level.

### Record changes in docs/changes.md
This file is the final guide. Do not edit it unless Member 1 asks. Record every change in [docs/changes.md](docs/changes.md), which is loaded below:

@docs/changes.md

- Each pull request, and each push of decisions or docs to `main`, adds one line for its own work, whatever its size. Small fixes made together share that line.
- If a change alters a rule in this file or settles an open decision, write the full new rule in the entry and name the section it replaces. Where the two files differ, the newest entry in `docs/changes.md` wins.
- Never record your own suggestion as a decision until the user approves it. Put long details in other `docs/` files and link to them.
- Tell the user what you recorded, so they can share it with the team.

**Member 1's check:** when working with Member 1, at the start of a session and before merging a pull request, fetch and compare teammates' branches and new commits on `main` with `docs/changes.md`. Add any missing line, and tell Member 1 what was missing. Log unmerged work as `(draft, not merged)` and remove that note once it is merged. Proposals in a draft are not decisions.

### Teamwork
- Pull the latest changes before starting, so this file and `docs/changes.md` are current.
- **Decisions and docs:** any member can commit and push these directly to `main`. This means `CLAUDE.md` (only when Member 1 asks) and the files in `docs/`. No branch or pull request is needed.
- **Code:** never commit or push it directly to `main`. Create a branch named `feature/<short-name>` and open a pull request. Everything outside `CLAUDE.md` and `docs/` counts as code, including config, database schema, seed data and tests. Docs that belong to a code change go in the same branch.
- Members merge their own pull requests. No teammate review is needed.
- **Claude Code never commits, pushes or merges, for any member.** This covers code, decisions and docs. Claude edits the files, then gives the member the exact Git commands to run themselves.
- Commit messages and pull requests never credit Claude: no `Co-Authored-By: Claude` line and no "Generated with Claude Code" text.
- If this file or `docs/changes.md` has a merge conflict, show both versions to the user. Do not pick one yourself.
