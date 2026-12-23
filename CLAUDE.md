# CLAUDE.md

Shared source of truth for this project. Every teammate's Claude Code reads this file at the start of a session. If code, chat or assumptions conflict with it, stop and ask.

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

1. **Salary:** player receives a monthly salary, and any loan repayment is due.
2. **Budget:** player splits the money between Needs, Wants, Savings and, optionally, Investments.
3. **Care:** player buys food, soap and other items for the pet.
4. **Life event:** one random event appears with three choices.
5. **Result:** pet stats and money update; show what changed, why, and a short tip.

After the final month, show the game-over screen, then the financial report and player evaluation.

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
- **Money:** needs balance, wants balance, savings, investments, debt
- **Progress:** current month, savings goal, event history, monthly history (for charts and the report)

Modules return their effects (for example: savings -80, health +30). One shared server-side update function applies them, so no module edits another module's values directly.

## Database

Accessed only through Drizzle ORM (`drizzle-orm/libsql` with `@libsql/client`). Migrations use Drizzle Kit with the `turso` dialect.

- **Development:** a local SQLite file.
- **Production:** Turso, an online database that works like SQLite.
- Environment variables choose which database to use. The code is the same for both.
- Only Member 1 changes the schema. Others ask Member 1 for changes.

Proposed tables, with relationships:

- `users` (role: player or admin)
- `sessions` → users
- `games` → users
- `monthly_records` → games
- `transactions` → games, monthly_records
- `loans` → games
- `investments` → games
- `events`, `event_choices` → events
- `event_history` → games, events, event_choices

Full CRUD: admins on events and choices; players create, read and delete their own games and update them by playing; users register and manage their own account. Member 1 keeps the schema file, the seed script and the database diagram. Put the full schema notes and the diagram in `docs/`.

## Security

- Registration and login are required. There is no guest play.
- Roles: player and admin. Players can access only their own games; the server checks ownership on every request.
- Passwords are hashed with bcrypt, cost factor 10 or higher. Never lower the cost to save CPU time. Test login speed on Render and report the result. If it is slow, do not lower the cost.
- Hash and compare passwords asynchronously, so a login never blocks the server.
- Passwords are limited to 72 bytes (UTF-8 bytes, not characters), because bcrypt ignores anything longer. Reject longer passwords on both client and server.
- **Login rate limit (Member 2):** at most 5 failed attempts per 15 minutes for each combination of account and IP address. A successful login resets the count.
- Failed logins always show the same generic message, so the response never reveals whether an account exists.
- Behind Render's proxy, set Express `trust proxy` to the number of proxy hops (commonly 1 on Render), never `true`. After deploying, check that `req.ip` shows the real client IP.
- Never log, return or send passwords or hashes, including in error messages and API responses.
- Validate input on both client and server. The server's validation is the one that counts.
- Use Drizzle's parameterised queries. Never build SQL from user input. Any raw SQL must use bound parameters.
- Prevent XSS: let React escape output, never render untrusted HTML, and treat admin-written event text as untrusted.
- Sessions are stored in the database, so they survive Render restarts. They use an httpOnly, Secure, SameSite cookie, with a session timeout and a logout that ends the session on the server.
- Secrets, including the Turso auth token, live only in `.env` locally and in Render's environment settings. Never commit them.
- Required tests: registration, login with the correct password, login with a wrong password, and the rate limit.

## Version 1 scope

**Build:**
- Registration, login, logout and session timeout, with player and admin roles
- One animated tiger pet with visible states: healthy, hungry, dirty, sick, happy
- Main menu, instructions, pet home screen and game-over screen
- Monthly salary, budget screen, and income and expense tracking
- Pet care and a small item shop
- Savings with one goal, simple investment options, loans and repayment
- 20 life events, each with three choices, consequences and a short lesson
- Admin screen to create, read, update and delete life events
- Dashboard, progress charts, final financial report and player evaluation
- README, architecture diagram, database diagram and demo plan

**Do not build yet:** mini-games, savings interest, pet evolution, multiple pets, leaderboards, multiplayer, real-money features, AI chat.

## Team roles

Ask the user which member they are if it is unclear. Stay inside that member's area. If a task needs changes in someone else's area, say so before editing.

### Member 1 (Damia) - Project leader, database, server core and integration
- Coordinate the project and monitor progress
- Database design: tables, relationships, the Drizzle schema file and the seed script
- Express setup
- Own the shared game state and the server-side update function
- Game save and load API
- Integrate all modules, run integration tests and test the complete game

### Member 2 - Accounts, salary, budgeting and pet shop
- Registration, login, logout and sessions, including the login rate limit
- Monthly salary, and income and expense tracking
- Budgeting: Needs, Wants, Savings, Investments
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
- Random event selection, without repeats in one game
- The consequences of each choice, with a short financial lesson
- Events API
- Admin event management (create, read, update, delete)

### Member 5 - UI/UX, art and presentation screens
- UI theme and shared components
- Original tiger artwork and animations for every pet state; must not resemble an existing tiger character, mascot or bank logo
- Responsive design and accessibility
- Main menu, instructions and game-over screen
- Dashboard and financial progress charts
- Final financial report and player evaluation screen

### Rules for every member
- Only Member 1 changes the database schema. Others request changes through Member 1.
- Each member writes the queries, validation, error handling, tests and documentation for their own module.

### Shared boundaries
- **Database:** Member 1 owns the schema, migrations and seed script. Each member writes the queries for their own module.
- **Game state:** Member 1 owns the game state and the update function. Other modules return effects and never edit another module's values.
- **Pet:** Member 3 decides which state applies; Member 5 draws and animates it.
- **Money:** Member 2 handles salary and spending; Member 3 handles savings, investments and debt.
- **Events:** Member 4 writes the event data and returns each choice's effects; Member 1's seed script loads the events into the database.
- **Screens:** Members 2-4 build their own screens using Member 5's components.

## Tech stack

| Part | Tool |
|---|---|
| Frontend | React + Tailwind CSS |
| Backend | Node.js + Express REST API |
| Database | Drizzle ORM + `@libsql/client`: a local SQLite file for development, Turso in production |
| Auth | bcrypt (cost 10 or higher), sessions stored in the database |
| Charts | Recharts |
| Hosting | Render free web service, serving the React frontend and Express API together |

### Hosting notes (Render free plan)
- Local files are lost on every restart, redeploy and spin-down. Never store data, sessions or uploads on the server's disk. Everything persistent goes in Turso.
- The service spins down after 15 minutes without traffic and can take up to a minute to wake. Open the site before a demo to wake it.
- Check the current Drizzle, Turso and Render docs before setup. Drizzle's newest Turso guide uses a beta driver; we use the stable `@libsql/client` route.

Add the real install, run, test, build and deploy commands here after scaffolding.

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

Do not choose these silently. If a task depends on one, ask the user, then record the answer.

- [ ] Visual theme, art style and the tiger's look, name and personality
- [ ] Target age group
- [ ] Language: English, Malay or both
- [ ] Balance values: income, prices, stat changes, borrowing cost
- [ ] Game length in months (12 suggested)
- [ ] Investment options, returns and risks
- [ ] How the final player evaluation is scored
- [ ] Who owns the Render and Turso accounts, the deployment and its secrets
- [ ] Names of the people in roles 2-5

## Instructions for Claude Code

### Avoid guessing
- Read this file and the relevant existing code before making changes.
- Do not invent features, requirements, financial facts or team decisions. If something is missing, ask.
- Describe a feature as existing only after checking the code.
- Do not mark a requirement as done unless you have checked it in the code.
- Temporary values are fine when needed to proceed. Mark them `TODO: placeholder` and tell the user.
- If a request conflicts with this file, point it out and ask which one is right.

### Check against the rubric
Before finishing any feature, check it against the [Assessment rubric](#assessment-rubric) and tell the user what is still missing for the Excellent level.

### Keep this file updated
When the user makes or approves a **prominent change**, update this file as part of the same task.

**Prominent changes:** core idea or game rules, scope, theme, tech stack, folder structure, database structure, commands, or any resolved open decision.

**Not prominent:** bug fixes, small styling changes, refactors, wording tweaks.

When updating:
1. Edit the relevant section so it states the current truth. Do not leave old and new versions side by side.
2. Remove any open decision that is now settled.
3. Add one line to the change log.
4. Tell the user what changed here, so they can share it with the team.

Never record your own suggestion as a decision until the user approves it. Keep this file short; put long details in `docs/` and link to them.

### Teamwork
- Pull the latest changes before starting, so this file is current.
- Never commit or push directly to `main`. Create a branch named `feature/<short-name>` and open a pull request.
- A teammate must review a pull request before it is merged.
- If this file has a merge conflict, show both versions to the user. Do not pick one yourself.

## Change log

Newest first. Format: `YYYY-MM-DD - change - who`

- 2026-12-22 - Hosting: one Render free web service; Turso in production and a local SQLite file in development, both through Drizzle + @libsql/client; sessions stored in the database; login rate limit of 5 failures per 15 minutes per account and IP, with a generic error and trust proxy - Damia
- 2026-12-22 - Backend moved from Cloudflare Workers + D1 to Node.js + Express with a local SQLite file; bcrypt (cost 10 or higher, async, 72-byte limit), login rate limiting, no logging of passwords or hashes, required auth tests - Damia
- 2026-12-22 - Targeted the SSE3308 rubric: stack is now React + Express on Cloudflare Workers + D1 with Drizzle (replaces Firebase); server-authoritative logic; login required with player and admin roles; security, database, experience and rubric sections; admin event CRUD; role duties expanded - Damia
- 2026-12-22 - Named the game Pawket; the pet is a tiger - Dania
- 2026-12-22 - Added team roles; rounds are now monthly; added investments, 20 events with three choices, final report and pull request rules - Dania
- 2026-12-22 - Initial game concept and version 1 scope - Dania
