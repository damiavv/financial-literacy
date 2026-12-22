# CLAUDE.md

Shared source of truth for this project. Every teammate's Claude Code reads this file at the start of a session. If code, chat or assumptions conflict with it, stop and ask.

## Project

- **Name:** Pawket (paw + pocket)
- **Pet:** a tiger, in an original design
- **What it is:** a web-based virtual pet simulation game that teaches budgeting, saving and financial decision-making.
- **Pitch:** your pet's wellbeing depends on how well you budget, save and handle surprise expenses.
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

## Game state

Shared by every module. Do not rename or restructure it without telling the whole team.

- **Pet stats (0-100):** hunger (100 = full), cleanliness, happiness, health
- **Money:** needs balance, wants balance, savings, investments, debt
- **Progress:** current month, savings goal, event history, monthly history (for charts and the report)

Modules return their effects (for example: savings -80, health +30). One shared update function applies them, so no module edits another module's values directly.

## Version 1 scope

**Build:**
- One tiger pet with visible states: healthy, hungry, dirty, sick, happy
- Main menu, instructions, pet home screen and game-over screen
- Monthly salary, budget screen, and income and expense tracking
- Pet care and a small item shop
- Savings with one goal, simple investment options, loans and repayment
- 20 life events, each with three choices, consequences and a short lesson
- Dashboard, progress charts, final financial report and player evaluation

**Do not build yet:** mini-games, savings interest, pet evolution, multiple pets, leaderboards, multiplayer, real-money features, AI chat.

## Team roles

Ask the user which member they are if it is unclear. Stay inside that member's area. If a task needs changes in someone else's area, say so before editing.

### Member 1 - Project leader, pet core and integration
- Coordinate the project and monitor progress
- Design the game flow and navigation
- Own the shared game state and the update function
- Build pet stat rules and pet states (hungry, dirty, sick, happy)
- Build the main menu, instructions, pet home screen and game-over screen
- Integrate all modules and test the complete game

### Member 2 - Salary, budgeting and pet care spending
- Monthly salary, and income and expense tracking
- Budget screen: Needs, Wants, Savings, Investments
- Pet shop: food and soap (needs), toys and accessories (wants)
- Calculate remaining cash after expenses

### Member 3 - Savings, investments and debt
- Savings, emergency fund and savings goal
- Simple investment options with different risk levels
- Loans, repayments and outstanding debt
- Calculate financial progress and provide the figures for the dashboard and report

### Member 4 - Life events and decisions
- Write 20 life events: pet emergencies, player expenses, temptations and bonuses
- Give each event three choices, with effects on money and pet stats
- Random event selection, without repeats in one game
- A short financial lesson and feedback for every choice

### Member 5 - UI/UX, pet art and financial report
- Visual theme, icons, buttons and shared UI components
- Original tiger artwork for every pet state; must not resemble an existing tiger character, mascot or bank logo
- Dashboard and financial summary layouts
- Financial progress charts
- Final financial report and player evaluation screen

### Shared boundaries
- **Pet:** Member 1 decides which state applies; Member 5 draws it.
- **Money:** Member 2 handles salary and spending; Member 3 handles savings, investments and debt.
- **Events:** Member 4 returns the effects; the shared update function applies them.
- **Screens:** Members 1-4 build their own screens using Member 5's components.

## Tech stack (proposed, not confirmed)

| Part | Proposed tool |
|---|---|
| Frontend | React + Tailwind CSS |
| Login and saved progress | Firebase Auth + Firestore |
| Charts | Recharts |
| Hosting | Vercel or Firebase Hosting |

Confirm the stack with the team before scaffolding. Then update this section and add the real install, run, test and build commands here.

## Code guidelines

- Keep game rules in plain functions, separate from UI components, so they can be tested.
- Keep events, prices and balance values in data/config files, not hard-coded in components.
- Test the money and pet-stat rules.
- Never commit API keys, passwords or `.env` files.

## Open decisions

Do not choose these silently. If a task depends on one, ask the user, then record the answer.

- [ ] Visual theme, art style and the tiger's look, name and personality
- [ ] Target age group
- [ ] Language: English, Malay or both
- [ ] Final tech stack
- [ ] Balance values: income, prices, stat changes, borrowing cost
- [ ] Game length in months (12 suggested)
- [ ] Investment options, returns and risks
- [ ] How the final player evaluation is scored
- [ ] Is login required, or can people play as guests?
- [ ] Name of the person in each member role

## Instructions for Claude Code

### Avoid guessing
- Read this file and the relevant existing code before making changes.
- Do not invent features, requirements, financial facts or team decisions. If something is missing, ask.
- Describe a feature as existing only after checking the code.
- Temporary values are fine when needed to proceed. Mark them `TODO: placeholder` and tell the user.
- If a request conflicts with this file, point it out and ask which one is right.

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

- 2026-12-22 - Named the game Pawket; the pet is a tiger - Dania
- 2026-12-22 - Added team roles; rounds are now monthly; added investments, 20 events with three choices, final report and pull request rules - Dania
- 2026-12-22 - Initial game concept and version 1 scope - Dania
