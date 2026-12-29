# Member 4: life events

**Owner:** Member 4
**Status:** draft for team feedback. Nothing here is a team decision yet.
**Read with:** `CLAUDE.md` (Game loop, Effects, Preventing stuck players), `docs/member3-interface.md` (savings and loans) and `docs/member3-pet-rules.md` (pet stats, sickness event).

This file lists the 20 life events, their choices, effects and lessons, and how an event is picked. The events API and admin screen will be planned in a later version of this file.

**Every amount and stat change is a `TODO: placeholder`.** Salary and prices are still open (Member 2). Amounts are sized for an example salary of RM1,000 a month, the same example Member 3 uses, so they can be scaled once the salary is decided. In the seed data file every amount is stored in whole sen (RM80 = 8000).

**Wording is a draft in English.** Target age group and language are still open decisions, so the text may change.

---

## 1. Rules every event follows

1. **Three choices.** Each choice has a short result text, a list of [effects](../CLAUDE.md#effects) (each with a reason the player sees) and a lesson of 1-2 supportive sentences.
2. **At least one free choice that is always available.** It costs no money and has a fair consequence the player can recover from. In the tables it is marked **(free)**.
3. **Loans are only an extra option.** A loan choice is shown only if Member 3's `canTakeLoan` allows it; otherwise it is greyed out with the reason.
4. **Paying needs enough money.** A choice that pays from Savings, Needs or Wants is available only if that balance covers the whole cost (`canAffordFromSavings` for Savings). Otherwise it is greyed out with the reason, for example "You need RM80 in Savings for this".
5. **Bonus money goes into Unallocated**, and the player budgets it next month.
6. **No shaming.** Lessons explain the trade-off. They never call a choice stupid or wrong.

### How each payment type becomes effects

| Pays from | Effects |
|---|---|
| Savings | Member 3's `payFromSavings` (savings −cost) |
| Needs or Wants | Number change: needs or wants −cost |
| Loan | Member 3's `takeLoan` ("take loan" record action: the borrowed amount goes into Needs), then needs −cost to pay the bill. The player sees the total owed, for example "RM88 repaid over 3 months" |
| Bonus | Number change: unallocated +amount |

---

## 2. The 20 events

Kinds: 5 pet emergencies, 5 player expenses, 5 temptations, 5 bonuses.

### Pet emergencies

#### E01 Your tiger is sick
*Your tiger is sneezing and won't eat. The vet says treatment costs RM80.*
Sizes from `docs/member3-pet-rules.md` section 5.

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Pay the vet from savings | Savings RM80 | health −10 | Treated early, so your tiger bounces back fast. *An emergency fund turns a scary surprise into a small bump.* |
| Borrow to pay the vet | Loan RM80 (RM88 owed) | health −10 | Your tiger is treated, and you'll repay RM88 over 3 months. *Borrowing helps in a pinch, but it costs extra.* |
| Wait and care at home **(free)** | — | health −55 | Your tiger gets sick and needs a few weeks of good food and baths to recover. *Saving a little each month means next time you can pay for care straight away.* |

#### E02 Hurt paw
*Your tiger slipped while playing and is limping. The clinic charges RM50.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Go to the clinic | Savings RM50 | health −5 | The paw is bandaged and heals quickly. *Small emergencies are what savings are for.* |
| Borrow for the clinic | Loan RM50 (RM55 owed) | health −5 | The paw heals; the loan is repaid over 3 months. *A loan solves today's problem but takes from future months.* |
| Rest at home **(free)** | — | health −20, happiness −10 | The paw heals slowly and your tiger is bored indoors. *Free options often cost time and comfort instead of money.* |

#### E03 Fleas!
*Your tiger keeps scratching. A flea treatment costs RM40.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Buy the flea treatment | Savings RM40 | cleanliness +10 | The fleas are gone in a day. *Spending a little early can stop a problem from growing.* |
| Borrow for the treatment | Loan RM40 (RM44 owed) | cleanliness +10 | Fleas gone, loan to repay. *Even small loans add a fee, so they're best for things you can't put off.* |
| Comb them out yourself **(free)** | — | cleanliness −15, happiness −10 | It works, slowly, and your tiger is grumpy. *Doing it yourself saves money but takes effort.* |

#### E04 The neighbour's flowerpot
*Your tiger knocked over the neighbour's flowerpot. A new one costs RM40.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Pay from your fun money | Wants RM40 | — | The neighbour is happy, and your savings are untouched. *Fun money can cover small surprises too.* |
| Pay from savings | Savings RM40 | — | Sorted quickly. *That's what an emergency fund is for, so remember to top it up.* |
| Help in their garden instead **(free)** | — | cleanliness −15 | You spend Saturday digging, and your tiger gets very muddy. *Sometimes you can pay with time instead of money.* |

#### E05 Vaccination reminder
*The clinic reminds you that your tiger's yearly vaccine is due. It costs RM60.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Book the vaccine | Savings RM60 | health +10 | Quick and easy. *Costs you know are coming are easier when you save for them ahead.* |
| Go to the free community vaccine day **(free)** | — | health +10, happiness −10 | Free, but the queue was long and noisy. *It's worth looking for free or cheaper options before you pay.* |
| Skip it this year **(free)** | — | health −10 | Your tiger is a little less protected. *Skipping prevention can lead to bigger bills later.* |

### Player expenses

#### E06 Cracked phone screen
*You dropped your phone and the screen cracked. Repair costs RM150.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Repair it from savings | Savings RM150 | — | Good as new. *Savings let you fix things without stress.* |
| Borrow for the repair | Loan RM150 (RM165 owed) | — | Fixed, with 3 repayments ahead. *Before borrowing, ask: can this wait?* |
| Keep using it carefully **(free)** | — | happiness −5 | It still works, just not as nicely. *Not every problem needs fixing right away.* |

#### E07 Bicycle breaks down
*Your bicycle's chain snapped. The repair is RM100.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Fix it from savings | Savings RM100 | — | Back on the road. *An emergency fund keeps daily life running smoothly.* |
| Borrow for the repair | Loan RM100 (RM110 owed) | — | Fixed, with repayments for 3 months. *Loans make next month's budget tighter.* |
| Walk and take the bus **(free)** | — | happiness −10, cleanliness −5 | Longer trips mean less playtime with your tiger. *Free choices can still cost you time.* |

#### E08 Leaking pipe
*A pipe under the sink is leaking. A plumber charges RM70.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Call the plumber | Savings RM70 | — | Fixed properly in an hour. *Home repairs are a common reason to keep savings.* |
| Borrow for the plumber | Loan RM70 (RM77 owed) | — | Fixed, loan to repay. *Borrowing for repairs is fine sometimes, but savings cost nothing extra.* |
| Fix it yourself **(free)** | — | cleanliness −15, happiness −5 | It took all weekend, and the floor got wet and messy. *DIY saves money if you're ready for the effort.* |

#### E09 Course book needed
*Your class needs a new book. A new copy costs RM60.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Buy it new | Savings RM60 | — | Fresh and clean. *Planned expenses are easier when you know about them early.* |
| Buy a second-hand copy | Needs RM20 | — | Same book, a third of the price. *Comparing options can save a lot.* |
| Borrow it from the library **(free)** | — | happiness −5 | Free, but you had to wait for it. *Free resources are there for everyone, so use them!* |

#### E10 A friend asks to borrow money
*A friend is short this month and asks to borrow RM50.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Lend RM50 from savings | Savings RM50 | happiness +5 | Your friend is grateful. *Only lend what you could manage without if it isn't paid back.* |
| Lend RM20 from your fun money | Wants RM20 | happiness +5 | You helped in a way that fits your budget. *You can help without risking your own needs.* |
| Kindly say no **(free)** | — | — | Your friend understands. *Saying no to protect your budget is okay.* |

### Temptations

#### E11 Flash sale on sneakers
*Your favourite sneakers are on sale for RM120, today only!*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Buy with fun money | Wants RM120 | happiness +10 | New sneakers! *Spending your Wants money on something you love is what it's for.* |
| Buy with savings | Savings RM120 | happiness +10 | New sneakers, but your emergency fund is smaller. *"Today only" is a trick to rush you, so check your plan first.* |
| Skip it **(free)** | — | — | Your money stays where you planned it. *There will always be another sale.* |

#### E12 Buy now, pay later phone
*A new phone costs RM600. The shop offers "buy now, pay later".*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Buy now, pay later | Loan RM600 (RM660 owed) | happiness +15 | You have the new phone, and RM220 a month to repay for 3 months. *"Pay later" is still a loan, with fees on top.* |
| Pay in full from savings | Savings RM600 | happiness +15 | New phone, no debt, but much smaller savings. *Big buys are best planned for with a savings goal.* |
| Keep your current phone **(free)** | — | — | It still works fine. *Wanting something new is normal; waiting is a choice too.* |

#### E13 Concert night
*Friends invite you to a concert. Tickets are RM150.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Go to the concert | Wants RM150 | happiness +15 | An amazing night! *Fun is part of a healthy budget when it fits your plan.* |
| Suggest a picnic instead | Wants RM20 | happiness +10 | Everyone had fun for much less. *Cheaper plans can be just as fun.* |
| Stay home **(free)** | — | happiness −5 | A quiet night in. *Missing out sometimes is okay; there will be other nights.* |

#### E14 Limited-edition tiger toy
*An advert shows a "limited edition" tiger toy for RM80.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Buy the limited edition | Wants RM80 | happiness +10 | Your tiger loves it! *"Limited edition" makes things feel urgent; check whether it's worth it to you.* |
| Buy a normal toy | Wants RM20 | happiness +8 | Almost as much fun for a quarter of the price. *The cheaper option is often nearly as good.* |
| Make a toy from a cardboard box **(free)** | — | happiness +5 | Your tiger is thrilled with the box. *Fun doesn't always need money.* |

#### E15 Free trial ending
*Your streaming free trial ends tomorrow. After that it's RM30 a month.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Keep the subscription | Wants RM30 | happiness +5 | More shows to watch. *Small monthly costs add up, so review them often.* |
| Share a family plan | Wants RM10 | happiness +5 | Same shows, lower cost. *Sharing can cut costs a lot.* |
| Cancel before it renews **(free)** | — | — | No charge. *Set a reminder when a free trial starts.* |

### Bonuses

All bonus choices are free, so the free-choice rule is always met.

#### E16 Birthday money
*Your family sends RM100 for your birthday!*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Add it all to next month's budget **(free)** | — | unallocated +100 | Extra money to plan with. *Planning surprise money helps it go further.* |
| Treat yourself now (RM30) **(free)** | — | unallocated +70, happiness +10 | A little treat, and the rest to plan with. *Enjoying part of a gift and saving the rest is a good balance.* |
| Buy your tiger extra food (RM30) **(free)** | — | unallocated +70, hunger +15 | A happy, full tiger. *Using extra money on needs gives your budget breathing room.* |

#### E17 Weekend job offer
*A shop offers you weekend shifts this month.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Work every weekend **(free)** | — | unallocated +150, happiness −10, cleanliness −10 | Good pay, but you're tired and your tiger misses you. *Extra income costs time; balance both.* |
| Work one weekend **(free)** | — | unallocated +70, happiness −5 | A bit of extra money and still time to play. *A little extra income can make a real difference.* |
| Say no and rest **(free)** | — | happiness +5 | A relaxing month with your tiger. *Rest matters too.* |

#### E18 You won a prize!
*Your drawing won a contest. Choose RM200 cash or a pet supplies hamper.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Take the cash **(free)** | — | unallocated +200 | RM200 to plan with next month. *Cash gives you the most choice.* |
| Take the hamper **(free)** | — | hunger +20, cleanliness +20, happiness +10 | Food, soap and toys for your tiger! *Supplies you'd buy anyway are as good as money saved.* |
| Half cash, half supplies **(free)** | — | unallocated +100, hunger +10, cleanliness +10 | A bit of both. *Splitting is a smart way to cover today and tomorrow.* |

#### E19 Clear out old things
*You find clothes and games you no longer use. They could sell for RM80.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Sell everything **(free)** | — | unallocated +80, happiness −5 | RM80 earned, but packing parcels took the whole weekend. *Unused things can turn into money.* |
| Sell a few things **(free)** | — | unallocated +40 | A quick RM40. *Even a small clear-out helps.* |
| Keep everything **(free)** | — | — | Nothing changes. *That's fine; just ask yourself if you'll use them.* |

#### E20 Your tiger in an advert
*A pet food brand wants your tiger in an advert and offers RM120.*

| Choice | Pays from | Effects | Result and lesson |
|---|---|---|---|
| Accept the job **(free)** | — | unallocated +120, happiness −10, cleanliness −10 | RM120 earned after a long, muddy outdoor shoot. *Earning money takes effort, so it's worth spending wisely.* |
| Accept and give RM20 to an animal shelter **(free)** | — | unallocated +100, happiness −5 | You earned money and helped other animals. *Giving a little feels good and can fit any budget.* |
| Say no thanks **(free)** | — | — | Your tiger stays a regular tiger. *Not every offer is worth your time.* |

---

## 3. Picking the event

- The server picks the month's event when Care week 4 ends, saves it on the game, and moves to the `event` step. Refreshing cannot change it.
- **No repeats until every available event has appeared** (`CLAUDE.md`). The server picks at random from the available events not yet shown in this round of events. When none are left, a new round starts and all of them can appear again.
- "Available" means the event exists and an admin has not switched it off. If an admin adds an event mid-game, it joins the current round.
- *Suggestion:* when a new round starts, don't pick the event that ended the last round, so the player never sees the same event two months in a row.
- The random source is passed into the rule, so tests can fix the pick (as in Member 3's rules).

## 4. Rule functions (plan)

Plain server functions: no database or HTTP inside.

| Function | Returns |
|---|---|
| pickEvent(events, history, random) | the event for this month |
| getChoiceOptions(state, event) | each choice, whether it is available, and the reason if not |
| resolveChoice(state, event, choiceId) | the list of effects, the result text and the lesson; refused if the choice is unavailable |
| validateEvent(event) | for the admin screen: exactly three choices, at least one free and always-available choice, amounts and stat changes within limits, all text present |

## 5. Questions for the team

1. **Member 1, schema:** each choice needs a payment type (none, savings, needs, wants, loan), a cost, a list of effects, a result text and a lesson. Can `event_choices` store this? I'd suggest the effects as a JSON column validated by the server, or a separate `event_choice_effects` table. Your call.
2. **Member 1, the update function:** a loan choice adds money to Needs and then takes the cost from Needs in the same list. Please check the "never below 0" rule against the result of the whole list, not after each effect, or the order must stay loan first.
3. **Member 1, deleting events:** `event_history` points to events. Should an admin "delete" switch an event off instead, so history stays correct?
4. **Member 3:** the sickness event uses your sizes. The other health changes (−5 to −20) are mine; please check they fit your recovery rules.
5. **Member 3:** E12 uses a loan for a want ("buy now, pay later"). Your rules say the loan money goes into Needs. Is that fine for this one event, or should I drop it?
6. **Member 2:** E09 and E04 pay from Needs and Wants left over after Care. Do leftover Needs and Wants carry into the next month?
7. **Everyone:** target age group and language, which affect the wording.

## 6. What others need to do

- **Member 1:** answer questions 1-3; load the seed data file in the seed script.
- **Member 3:** answer questions 4-5.
- **Member 2:** answer question 6; once salary is set, I'll rescale the amounts.
- **Member 5:** the event screen needs a way to show an unavailable choice with its reason (not by colour alone), and the result screen needs stat and money changes with their reasons.
