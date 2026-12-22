# Member 3 interface: savings, investments and debt

**Status:** DRAFT proposal from Member 3. Nothing here is agreed yet. Please review the parts that touch your area and reply with changes.

**Owner:** Member 3
**Needs review from:** Member 1 (game state, update function, flow), Member 2 (budget, salary), Member 4 (events), Member 5 (dashboard, charts, report)

This document is about what goes in and out of the savings, investments and debt rules. It does not choose a tech stack or any balance values. All numbers are `TODO: placeholder` until the team decides them.

---

## 1. What Member 3 owns

- Savings, the emergency fund and the one savings goal
- Simple investment options with different risk levels
- Loans, repayments and outstanding debt
- Financial progress figures for the dashboard and the final report

Every rule is a plain function. It reads the game state and **returns effects**. It never changes the state itself. Member 1's shared update function applies the effects (as CLAUDE.md requires).

## 2. Proposed game state fields (Member 1 decides)

CLAUDE.md lists `savings`, `investments`, `debt` and `savings goal`. To make loans and investments work, Member 3 proposes adding detail under those names. **This is a change to the shared game state, so the whole team needs to agree to it.**

| Field | CLAUDE.md today | Proposal | Why |
|---|---|---|---|
| savings | one number | keep one number (RM) | Simple. Never goes below 0. |
| investments | one number | a list of holdings: option, amount put in, current value, month started | Each risk level behaves differently, and the report needs gain or loss per holding. The total is calculated from the list. |
| debt | one number | a list of loans: amount borrowed, amount still owed, monthly repayment, month taken, reason | Shows how much is repaid each month and why the loan was taken (design rule 3). Total debt is calculated from the list. |
| savings goal | not specified | target amount, whether it has been reached, month it was reached | So the reward is given only once, and the report can show when it happened. |

## 3. Proposed effect format (Member 1 decides)

Each effect has:

- **target**: which value changes, for example `savings` or `health`
- **change**: the amount, for example `-80`
- **reason**: a short line the player sees, for example "Paid the vet from savings"

The reason is how the result screen shows *why* something changed (design rule 3). If Member 1 picks a different format, Member 3 will follow it.

## 4. Functions Member 3 will provide

Names are working titles. Every function is pure: same input, same output, no side effects.

### Savings and emergency fund
| Function | Input | Output | Used by |
|---|---|---|---|
| canAffordFromSavings | state, amount | yes/no | Member 4 (event choices) |
| payFromSavings | state, amount, reason | effects (savings down) | Member 4 |
| addToSavings | state, amount | effects (savings up) | Member 2 (budget step) |

### Loans and debt
| Function | Input | Output | Used by |
|---|---|---|---|
| takeLoan | state, amount, reason | effects (a new loan, money to cover the cost), or a refusal with a reason | Member 4 |
| getMonthlyRepaymentDue | state | RM amount | Member 2 (salary step), Member 5 (dashboard) |
| applyMonthlyRepayment | state | effects (debt down, money out) | Member 1 or 2: see question Q2 |
| getTotalDebt | state | RM amount | Members 1, 5 |

### Savings goal
| Function | Input | Output | Used by |
|---|---|---|---|
| getGoalProgress | state | amount saved, target, percent, reached yes/no | Member 5 |
| checkGoalReached | state | effects (the reward, once only) or nothing | Member 1 (end of month) |

### Investments
| Function | Input | Output | Used by |
|---|---|---|---|
| getInvestmentOptions | none (reads config) | list of options with risk level and description | Member 2 (budget screen), Member 5 |
| invest | state, option, amount | effects (a new holding) | Member 2 (budget step) |
| resolveMonthlyInvestments | state, random source | effects (each holding goes up or down, with reasons) | Member 1 (end of month) |

The random source is passed in so tests can fix the outcome.

### Financial progress
| Function | Input | Output | Used by |
|---|---|---|---|
| getFinancialSnapshot | state | month, savings, investments total, debt total, net worth, goal progress | Member 1 (monthly history), Member 5 (charts, report) |

Net worth = savings + investment value − debt. Proposed; Member 5 and the team may want other figures.

## 5. Proposed monthly order (Member 1 owns the flow)

1. Salary arrives (Member 2), and the loan repayment is taken (Member 3's rule; who calls it is Q2)
2. Budget: money goes to Needs, Wants, Savings and Investments (Member 2 calls `addToSavings` and `invest`)
3. Care and shop (Member 2)
4. Life event; may use `canAffordFromSavings`, `payFromSavings` or `takeLoan` (Member 4)
5. Investments resolve (`resolveMonthlyInvestments`)
6. Goal check (`checkGoalReached`)
7. Snapshot saved to the monthly history (`getFinancialSnapshot`)
8. Result screen shows all effects with their reasons

## 6. Rules Member 3 will follow

- Savings never go below RM0. A cost that savings can't cover is paid by a loan or a different event choice.
- Savings earn no interest (not in v1 scope).
- Debt must never trap the player (design rule 2): see Q4.
- No values are hard-coded in components. Rates, limits, investment options and the goal amount live in one finance config file, marked `TODO: placeholder` until decided.

### Config values needed (all undecided)
- Savings goal amount and reward
- Loan cost (how much extra is repaid), repayment length, maximum loan, maximum number of loans
- Investment options: names, risk levels, range of monthly gain or loss, lock period (if any)

## 7. Questions for the team

**Member 1**
- Q1. Do you accept the effect format in section 3, and the state fields in section 2?
- Q3. Does the monthly order in section 5 match your game flow?

**Member 1 and Member 2**
- Q2. Who calls `applyMonthlyRepayment` at the salary step? Member 3 owns the rule; salary is Member 2's step.

**Member 2**
- Q5. Should the budget screen call `addToSavings` and `invest`, or return the split and let Member 3 turn it into effects?

**Member 4**
- Q6. Do the savings and loan functions in section 4 cover what your events need? Should an event offer "borrow" only when savings can't cover the cost?

**Member 5**
- Q7. Is the snapshot in section 4 enough for the charts and the report? Which figures do you need for the player evaluation?

**Whole team (open decisions in CLAUDE.md)**
- Q4. If the player can't afford a repayment, what happens? Options: the repayment is pushed to next month, or it's taken from savings. Either way, the pet must not be stuck forever.
- Q8. Are the emergency fund and the savings goal the same pot or two separate pots?
- Q9. What is the reward for reaching the savings goal?
- Q10. Investment options, returns, risks, and whether money is locked for a period.
- Q11. Borrowing cost and loan limits.
