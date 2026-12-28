# Changes

Every change to Pawket, from every team member. `CLAUDE.md` is the guide; this file records what changed after it. Where they differ, the newest entry here wins.

- Newest first. Format: `YYYY-MM-DD - change - who`
- One line per pull request, added in the same branch.
- If a change alters a rule in `CLAUDE.md` or settles an open decision, write the full new rule and name the section it replaces.
- Mark unmerged work as `(draft, not merged)`. Proposals in a draft are not decisions.

## Log

- 2026-12-28 - Added the pet home screen plan in `docs/member3-pet-home.md`. Players see the hunger stat labelled "Fullness" (100 = full); it is still `hunger` in the game state and code. A "Finish care" button ends the Care step, runs the health check and cannot be undone; the game asks first if the pet is still hungry or dirty. Waiting for Damia to decide: how the game stores the current step of the month (not in the game state today), and who builds the end-of-month result screen - Member 3 (mardhatiayuni)
- 2026-12-28 - Finance rules decided by Member 3 (the team left these to Member 3). Settles the open decision "Investment options, returns and risks", and the borrowing cost and loan limit in "Balance values". Savings and the emergency fund are one pot; the savings goal is optional and set by the player, from 1 × to 3 × monthly salary (placeholder range) and above current savings, can be changed at the budget step until reached, and its reward is happiness +20 (never money); loans come only from event choices, with a 10% flat fee, repaid in 3 equal monthly parts, and total monthly repayments capped at 30% of salary; three funds (Steady, Balanced, Growth) with fixed monthly outcome tables, locked for 3 monthly updates and sold at the budget step into Savings; finance API routes and the monthly snapshot. Full rules in `docs/member3-interface.md`; replaces the earlier draft on `feature/yun`. Also added the pet rules in `docs/member3-pet-rules.md`: hunger, cleanliness and happiness drop at the start of each month from month 2; a health check after Care and before the life event raises health if the pet is fed and clean and lowers it if not; the state shown is the first match of sick, hungry, dirty, happy, healthy; the vet is only a choice inside a sickness event. All pet numbers are placeholders, so "stat changes" in "Balance values" stays open, and the timing needs Member 1's and Member 2's agreement - Member 3 (mardhatiayuni)
- 2026-12-25 - Added `docs/member2-plan.md` (pull request #2); the file is empty, so the plan itself still needs to be added - Member 2 (Nr-Izyani29)
- 2026-12-25 - Moved the change log from `CLAUDE.md` to this file; `CLAUDE.md` is now the final guide, and all later changes are recorded here - Damia
- 2026-12-25 - Added the unallocated balance (salary, repayments and event bonuses pass through it, and it must be 0 to finish budgeting), and every life event now needs a no-cost choice that is always available - Damia
- 2026-12-24 - Added effect rules: "update investment value" and "reach goal" actions, record actions also move the money, Needs, Wants and Savings never go below 0, and stuck-player rules for events and loan limits - Damia
- 2026-12-24 - Decided the game state and effect format, based on Member 3's proposal: investments and debt are lists in their own tables, money is stored as whole sen, totals are calculated, and effects are number changes or record actions applied all or none in one transaction - Damia
- 2026-12-24 - Every change is now recorded in the change log, one line per pull request; Member 1 checks for missing lines - Damia
- 2026-12-22 - (draft, not merged) Proposed interface for savings, investments and debt: state fields, effect format, functions, monthly order and open questions, in `docs/member3-interface.md` on branch `feature/yun` - Member 3 (mardhatiayuni)
- 2026-12-22 - Hosting: one Render free web service; Turso in production and a local SQLite file in development, both through Drizzle + @libsql/client; sessions stored in the database; login rate limit of 5 failures per 15 minutes per account and IP, with a generic error and trust proxy - Damia
- 2026-12-22 - Backend moved from Cloudflare Workers + D1 to Node.js + Express with a local SQLite file; bcrypt (cost 10 or higher, async, 72-byte limit), login rate limiting, no logging of passwords or hashes, required auth tests - Damia
- 2026-12-22 - Targeted the SSE3308 rubric: stack is now React + Express on Cloudflare Workers + D1 with Drizzle (replaces Firebase); server-authoritative logic; login required with player and admin roles; security, database, experience and rubric sections; admin event CRUD; role duties expanded - Damia
- 2026-12-22 - Named the game Pawket; the pet is a tiger - Dania
- 2026-12-22 - Added team roles; rounds are now monthly; added investments, 20 events with three choices, final report and pull request rules - Dania
- 2026-12-22 - Initial game concept and version 1 scope - Dania
