# Pawket architecture

**Owner:** Member 1 (Damia)
**Read with:** [database.md](database.md) for the tables, and [update-function.md](update-function.md) for how game changes are saved.

Pawket is one website with three parts: a React client in the browser, an Express server with a REST API, and a SQLite-compatible database. **The server decides everything.** The client shows results and sends the player's choices; it never calculates money or pet stats.

## 1. The whole system

```mermaid
flowchart TB
    subgraph browser["Player's browser"]
        client["React client<br/>screens, tiger, charts"]
    end

    subgraph render["Express server (one web service on Render)"]
        static["Built client files"]
        security["Security checks<br/>headers, request size"]
        login["Login check<br/>sessions and roles"]
        routes["API routes<br/>/api/..."]
        rules["Game rules<br/>budget, pet, finance, events"]
        update["Update function<br/>all changes or none"]
        errors["Error handler<br/>safe messages only"]
        drizzle["Drizzle ORM"]
    end

    db[("Database<br/>Turso in production<br/>SQLite file in development")]
    brevo["Brevo<br/>password reset emails"]

    client -->|"loads the website"| static
    client -->|"JSON over HTTPS"| security
    security --> login
    login --> routes
    routes --> rules
    rules -->|"list of effects"| update
    update --> drizzle
    routes -->|"reads and admin edits"| drizzle
    drizzle --> db
    routes -.->|"any failure"| errors
    login -->|"reset link"| brevo
```

The client and the API share one address, so the login cookie never has to be sent to another site. During development, Vite serves the client and passes `/api` requests to the Express server.

## 2. What happens when a player makes a choice

Every game action is designed to follow the same path, whether it is a budget, a purchase or a life event.

```mermaid
sequenceDiagram
    actor Player
    participant Client as React client
    participant Route as API route
    participant Rules as Game rules
    participant Update as Update function
    participant DB as Database

    Player->>Client: Makes a choice
    Client->>Route: POST /api/games/:gameId/...
    Route->>Route: Check login and input
    Route->>DB: Start a transaction
    Route->>DB: Load the game
    Route->>Route: Check the owner and the current step
    Route->>Rules: What does this choice do?
    Rules-->>Route: List of effects, each with a reason
    Route->>Update: Apply the effects
    Update->>Update: Check every effect
    alt Everything is allowed
        Update->>DB: Save the game, money history and stat history
        Route->>DB: Move to the next step and commit
        Route-->>Client: New values and reasons
        Client-->>Player: Bars move, and the reason is shown
    else Something is not allowed
        Route->>DB: Undo everything
        Route-->>Client: A clear message
        Client-->>Player: Nothing changed, and why
    end
```

Checking the step and making the change in one transaction means a double click or a refresh can never pay a salary or charge a cost twice.

## 3. One month in the game

The server stores the current step, and only the server moves it.

```mermaid
stateDiagram-v2
    [*] --> budget : New game, salary added
    budget --> care : Budget confirmed
    care --> care : End of weeks 1 to 3
    care --> event : End of week 4
    event --> result : Choice made
    result --> budget : Next month, salary added
    result --> finished : "Finish game", after every 12th month
    finished --> [*]
```

## 4. Where things are

| Part | Folder | What it does |
|---|---|---|
| Screens | `client/src/screens/` | One file for each page |
| Shared UI | `client/src/components/`, `client/src/charts/` | Buttons, stat bars, the animated tiger, charts |
| API calls | `client/src/lib/` | Sends requests and turns errors into friendly messages |
| Sample data | `client/src/sample/` | Lets the screens run without a server. Left out of the real build |
| Server setup | `server/src/app.js`, `server/src/index.js` | Security headers, routes, serving the client |
| Routes | `server/src/routes/` | Receives requests and sends responses. No game rules |
| Game core | `server/src/game/` | Game state, effects and the update function |
| Life events | `server/src/events/` | Picking, playing, checking and managing events |
| Money | `server/src/money/` | Salary, budget, shop, and income and spending |
| Finance | `server/src/finance/` | Savings goal, loans, investments and the monthly snapshot |
| Pet | `server/src/pet/` | Weekly drop, health check and pet states |
| Reports | `server/src/reports/` | Yearly and final reports, and the player evaluation |
| Accounts | `server/src/auth/` | Password hashing, login limit, reset links and emails |
| Game numbers | `server/src/config/` | Salary, pet and finance values, in one place for balancing |
| Database | `server/src/db/`, `server/drizzle/` | Tables, migrations and the seed script |
| Tests | `server/test/`, `client/src/test/` | Vitest |

## 5. Main design choices

| Choice | Why |
|---|---|
| All game rules run on the server | Players cannot change their money or stats from the browser |
| Modules return effects; one function applies them | Every change follows the same checks, and always has a reason to show the player |
| Money is stored as whole sen | No rounding errors |
| One Express server for the website and the API | One address and one free web service, with no cross-site setup |
| Turso in production | Render's free plan wipes local files on every restart. Turso works like SQLite, so the code is the same in both places |
| Game rules are plain functions, separate from routes | They can be tested without a browser or a server |
