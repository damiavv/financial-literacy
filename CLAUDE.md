# CLAUDE.md

Shared source of truth for this project. Every teammate's Claude Code reads this file at the start of a session. If code, chat or assumptions conflict with it, stop and ask.

## Project

- **Name:** TBD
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
| Reaches a savings goal | Earns a reward |

### Design rules

1. Saving everything must not be a winning strategy. Neither is spending everything.
2. The pet never dies. Players can always recover from mistakes.
3. Every consequence has a visible reason, so the player knows which choice caused it.
4. Teach through play. Tips are 1-2 short sentences, supportive, never shaming.
5. All money is in-game money, shown in RM. Never ask for real income, savings or bank details.

## Game loop

One round is one in-game week:

1. **Income:** player receives weekly income.
2. **Budget:** player splits it between Needs, Wants and Savings.
3. **Care:** player buys food, soap and other items for the pet.
4. **Event:** a surprise expense, temptation or bonus may appear, and the player chooses a response.
5. **Result:** pet stats, savings and debt update; show what changed, why, and a short tip.

### Example event

The pet falls sick and the vet costs RM80.

- **Enough savings:** pay, and the pet recovers quickly.
- **Not enough savings:** borrow and repay extra over later weeks, or wait and recover slowly.
- **Lesson:** an emergency fund makes surprises easier to handle.

## Game state

- **Pet stats (0-100):** hunger (100 = full), cleanliness, happiness, health
- **Money:** needs balance, wants balance, savings, debt
- **Progress:** current week, savings goal, event history

## Version 1 scope

**Build:**
- One pet with visible states: healthy, hungry, dirty, sick, happy
- Needs / Wants / Savings budget screen
- Pet care and a small item shop
- About 10 events, mixing emergencies, temptations and bonuses
- One savings goal
- Simple borrowing and repayment
- End-of-week result with a tip

**Do not build yet:** mini-games, savings interest, pet evolution, multiple pets, leaderboards, multiplayer, real-money features, AI chat.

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

- [ ] Game name
- [ ] Visual theme, art style and pet design
- [ ] Target age group
- [ ] Language: English, Malay or both
- [ ] Final tech stack
- [ ] Balance values: income, prices, stat changes, borrowing cost
- [ ] Game length: fixed number of weeks or endless
- [ ] Is login required, or can people play as guests?
- [ ] Who on the team owns which part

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
- If this file has a merge conflict, show both versions to the user. Do not pick one yourself.

## Change log

Newest first. Format: `YYYY-MM-DD - change - who`

- 2026-12-22 - Initial game concept and version 1 scope - Dania
