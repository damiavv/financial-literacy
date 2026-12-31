# Pawket database design

**Owner:** Member 1 (Damia)
**Status:** approved by Damia on 2026-12-29. The Drizzle schema is `server/src/db/schema.js`, and migrations are in `server/drizzle/`. Change this file and the schema together. Section 6 lists what other members still need to confirm.
**Read with:** `CLAUDE.md` (Game state, Effects, Database)

The database is SQLite in development and Turso in production, with the same tables in both. Only Member 1 changes the schema; ask Member 1 if your module needs something else.

## 1. Diagram

`PK` = primary key, `FK` = foreign key, `UK` = unique. GitHub draws this diagram automatically.

```mermaid
erDiagram
    users ||--o{ sessions : "logs in with"
    users ||--o{ password_reset_tokens : requests
    users ||--o{ games : plays
    games ||--o{ monthly_records : "has one per month"
    games ||--o{ savings_goals : "saves for"
    games ||--o{ loans : takes
    games ||--o{ investments : holds
    games ||--o{ event_history : meets
    games ||--o{ transactions : "money changes"
    games ||--o{ stat_changes : "pet changes"
    monthly_records ||--o{ transactions : groups
    monthly_records ||--o{ stat_changes : groups
    monthly_records ||--o| event_history : "has one event"
    events ||--|{ event_choices : offers
    events ||--o{ event_history : "appears in"
    event_choices |o--o{ event_history : "chosen in"
    loans |o--o{ transactions : "moves money in"
    investments |o--o{ transactions : "moves money in"

    users {
        integer id PK
        text username UK
        text email UK
        text password_hash
        text role
        integer created_at
    }
    sessions {
        integer id PK
        integer user_id FK
        text token_hash UK
        integer created_at
        integer expires_at
    }
    password_reset_tokens {
        integer id PK
        integer user_id FK
        text token_hash UK
        integer created_at
        integer expires_at
        integer used_at
    }
    games {
        integer id PK
        integer user_id FK
        integer current_month
        text current_step
        integer current_week
        integer hunger
        integer cleanliness
        integer happiness
        integer health
        integer unallocated_sen
        integer needs_sen
        integer wants_sen
        integer savings_sen
        integer created_at
        integer updated_at
    }
    savings_goals {
        integer id PK
        integer game_id FK
        integer target_sen
        integer month_set
        integer month_reached
    }
    monthly_records {
        integer id PK
        integer game_id FK
        integer month
        integer salary_sen
        integer repayment_sen
        integer spent_needs_sen
        integer spent_wants_sen
        integer added_savings_sen
        integer invested_sen
        integer unallocated_sen
        integer savings_sen
        integer investments_value_sen
        integer debt_owed_sen
        integer goal_target_sen
        integer goal_reached
        integer hunger
        integer cleanliness
        integer happiness
        integer health
        integer closed_at
    }
    loans {
        integer id PK
        integer game_id FK
        integer amount_borrowed_sen
        integer amount_owed_sen
        integer monthly_repayment_sen
        integer month_taken
        text reason
        text status
    }
    investments {
        integer id PK
        integer game_id FK
        text option_key
        integer amount_invested_sen
        integer current_value_sen
        integer month_started
        text status
        integer month_sold
        integer sale_value_sen
    }
    events {
        integer id PK
        text title
        text description
        text category
        integer is_active
        integer created_at
        integer updated_at
    }
    event_choices {
        integer id PK
        integer event_id FK
        integer position
        text label
        text effects
        text result_text
        text lesson
    }
    event_history {
        integer id PK
        integer game_id FK
        integer monthly_record_id FK, UK
        integer event_id FK
        integer choice_id FK
        integer chosen_at
    }
    transactions {
        integer id PK
        integer game_id FK
        integer monthly_record_id FK
        integer week
        text type
        text target
        integer change_sen
        text reason
        text item_key
        integer loan_id FK
        integer investment_id FK
        integer created_at
    }
    stat_changes {
        integer id PK
        integer game_id FK
        integer monthly_record_id FK
        integer week
        text stat
        integer change
        text reason
        integer created_at
    }
```

## 2. Rules for every table

- **Money** is whole sen, in columns ending in `_sen` (RM80 = 8000).
- **Times** are Unix timestamps. **Yes/no** values are 0 or 1.
- Columns are required unless marked *optional*.
- **Deleting a user** deletes their sessions, reset links and games. **Deleting a game** deletes everything that belongs to it.
- Foreign key checks must be switched on. Test this at setup in both SQLite and Turso, because SQLite does not always enforce them by default.
- The database checks the basic limits below as a safety net. The server still checks first, so the player gets a clear message.
- Tables with a `game_id` or `user_id` have an index on it, so loading a game stays fast.

## 3. Tables

### users
| Column | Notes |
|---|---|
| username | Unique. Stored in lowercase, so "Ali" and "ali" cannot both register |
| email | Unique, stored in lowercase. Used only to send a password reset link. Private: never shown to other users |
| password_hash | bcrypt hash only. Never returned by the API |
| role | `player` (default) or `admin`. The seed script creates the first admin |

### sessions
| Column | Notes |
|---|---|
| token_hash | A hash of the cookie's token, so a leaked database cannot be used to log in as someone |
| expires_at | 2 hours after the last activity; each request moves it forward. Logging out deletes the row |

### password_reset_tokens
One row for each reset link sent.

| Column | Notes |
|---|---|
| token_hash | A hash of the token in the link, so a leaked database cannot be used to reset passwords |
| expires_at | 30 minutes after the link is created (proposed) |
| used_at | *Optional.* Filled in when the link is used or replaced by a newer one, so it works only once |

### games
One row per game: the current state.

| Column | Notes |
|---|---|
| current_month | Starts at 1 |
| current_step | `budget`, `care`, `event`, `result` or `finished` |
| current_week | 1-4 during `care`, empty in every other step |
| hunger, cleanliness, happiness, health | 0-100 |
| unallocated_sen, needs_sen, wants_sen, savings_sen | Never below 0 |

Total investments and total debt are not stored here. They are calculated from the active rows in `investments` and `loans`.

### savings_goals
One row per goal. A player can have none.

| Column | Notes |
|---|---|
| target_sen | Changing an unreached goal updates this row |
| month_reached | *Optional.* Empty until the goal is reached, so it also answers "reached yes/no" |

The database allows only one unreached goal per game. After reaching it, the player can set a new one. The ranges are in `docs/member3-interface.md`, section 3.

### monthly_records
One row per game per month. It is created when the month starts, and the snapshot is filled in after the event choice. The snapshot columns are empty until then.

| Column | Notes |
|---|---|
| salary_sen to invested_sen | What came in and went out during the month |
| savings_sen, investments_value_sen, debt_owed_sen | Balances at the end of the month. Net worth is calculated from these three |
| unallocated_sen | Money not budgeted yet at the end of the month, such as an event bonus. Reports must count it |
| goal_target_sen, goal_reached | *Optional target.* The goal that month, and whether it was reached that month. Kept because the goal can change. Goal percent is calculated |
| hunger, cleanliness, happiness, health | Pet stats at the end of the month |
| closed_at | When the snapshot was saved |

### loans
| Column | Notes |
|---|---|
| amount_owed_sen | What is left to repay. Starts at the amount borrowed plus the fee |
| status | `active` or `paid`. It is `paid` exactly when nothing is owed |

### investments
| Column | Notes |
|---|---|
| option_key | The fund, for example `steady`. Fund details are in the finance config file |
| status | `active` or `sold` |
| month_sold, sale_value_sen | *Optional.* Filled in only when sold |

The lock needs no column: a holding can be sold when the current month is at least 3 after `month_started`.

### events
| Column | Notes |
|---|---|
| category | `pet_emergency`, `player_expense`, `temptation` or `bonus` |
| is_active | Inactive events are never picked for new months |

An event that has never appeared in a game can be deleted. Once it has appeared, the database refuses to delete it, so "delete" makes it inactive instead. Otherwise players would lose their history, or get stuck on a missing event.

### event_choices
Three rows per event, in positions 1-3.

| Column | Notes |
|---|---|
| effects | JSON list of effects, for example `[{"target":"savings","change":-8000,"reason":"Paid the vet from savings"}]` |
| result_text | What happened after this choice, shown on the result screen |
| lesson | The short financial tip shown on the result screen |

The database cannot check that an event has exactly three choices, or that one is free and always available. The server must check both, and every effect, whenever an admin saves an event.

### event_history
The event for each month.

| Column | Notes |
|---|---|
| monthly_record_id | Unique, so a month can never have two events |
| choice_id, chosen_at | *Optional.* Empty while the player is still deciding |

The row is created when Care ends, which is how this month's event is saved. The chosen option must belong to that event.

### transactions
Every money change, with its reason. Only the update function writes these rows. Used for income and expense tracking, and for the result screen.

| Column | Notes |
|---|---|
| week | *Optional.* 1-4 for Care purchases |
| type | `salary`, `budget`, `purchase`, `event`, `loan_taken`, `loan_repayment`, `investment_buy`, `investment_sell` or `investment_update` |
| target | `unallocated`, `needs`, `wants`, `savings`, `investments` or `debt` |
| change_sen | Plus or minus, never 0 |
| item_key | *Optional.* The shop item bought. Items and prices are in a config file |
| loan_id, investment_id | *Optional.* The loan or holding involved |

Moving money makes one row for each side. Investing RM50, for example, is −5000 on `savings` and +5000 on `investments`. Adding up a game's rows for one target must therefore give its current balance, which makes a good test.

### stat_changes
Every pet stat change, with its reason. Only the update function writes these rows. Without this table, refreshing the result screen would lose the explanation of why the pet changed (design rule 3).

| Column | Notes |
|---|---|
| week | *Optional.* 1-4 during Care, empty for event effects |
| stat | `hunger`, `cleanliness`, `happiness` or `health` |
| change | The real change after the 0-100 limit, never 0 |

## 4. Not in the database

- **Shop items, prices, salary, funds and pet numbers:** in config files, as `CLAUDE.md` requires.
- **Owned toys and accessories:** they are used once, so only the purchase is recorded, in `transactions`.
- **Pet state (hungry, sick and so on):** calculated from the stats every time.
- **Login attempts:** kept in the server's memory. There is only one server, and Render's sleep after 15 minutes without traffic is as long as the rate limit window. A restart or redeploy does clear the count.

## 5. Create, read, update and delete

| Who | Create | Read | Update | Delete |
|---|---|---|---|---|
| Player | Account, games | Own account, games, history and reports | Own account; games by playing | Own account, own games |
| Admin | Events and choices | All events | Events and choices | Events (made inactive if already used) |

## 6. To confirm

1. **Member 2:** do the reset link rules in `docs/member2-plan.md` fit `password_reset_tokens`?
2. **Member 4:** does the JSON effects list cover every event, including loans and bonuses?
3. **Members 3 and 5:** do `monthly_records` and `transactions` cover every chart and report figure?
