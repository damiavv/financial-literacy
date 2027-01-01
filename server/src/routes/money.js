import { eq } from 'drizzle-orm';
import { Router } from 'express';
import { games } from '../db/schema.js';
import { loadOwnGameState } from '../game/state.js';
import { applyEffects } from '../game/update.js';
import { AppError } from '../middleware/errors.js';
import { budgetEffects } from '../money/budget.js';
import { describeShop, purchaseEffects } from '../money/shop.js';
import { budgetSources, listMonths, listTransactions, summarise } from '../money/transactions.js';

// Budget, shop, and income and spending: docs/member2-plan.md, sections 3 to 6.
// `finance` is Member 3's fund rules, described in money/budget.js. Until it is passed in, the
// budget works without investing.
export function moneyRoutes({ db, requireUser, finance }) {
  const router = Router();

  router.get('/:gameId/budget', requireUser, async (req, res) => {
    const { id, month, step, money } = await loadOwnGameState(db, req.params.gameId, req.user.id);
    if (step !== 'budget') throw new AppError(409, "This month's budget is already set.");
    res.json({
      month,
      unallocated: money.unallocated,
      sources: budgetSources(await listTransactions(db, id, month), money.unallocated),
      money: { needs: money.needs, wants: money.wants, savings: money.savings },
      funds: (finance?.investmentOptions ?? []).map(({ key, name, risk }) => ({ key, name, risk })),
      minInvestment: finance?.minInvestmentSen ?? null,
    });
  });

  router.post('/:gameId/budget', requireUser, async (req, res) => {
    const result = await db.transaction(async (tx) => {
      const state = await loadOwnGameState(tx, req.params.gameId, req.user.id);
      const applied = await applyEffects(tx, state.id, budgetEffects(state, req.body, finance), { type: 'budget' });
      await tx.update(games).set({ currentStep: 'care', currentWeek: 1 }).where(eq(games.id, state.id));
      return applied;
    });
    res.json({
      month: result.state.month,
      step: 'care',
      week: 1,
      changes: toChanges(result),
      goalReached: result.goalReached,
    });
  });

  router.get('/:gameId/shop', requireUser, async (req, res) => {
    res.json(describeShop(await loadOwnGameState(db, req.params.gameId, req.user.id)));
  });

  router.post('/:gameId/shop/buy', requireUser, async (req, res) => {
    const { itemKey, week } = req.body ?? {};
    const result = await db.transaction(async (tx) => {
      const state = await loadOwnGameState(tx, req.params.gameId, req.user.id);
      const effects = purchaseEffects(state, { itemKey, week });
      return applyEffects(tx, state.id, effects, { type: 'purchase', itemKey });
    });
    res.json({ changes: toChanges(result), shop: describeShop(result.state) });
  });

  router.get('/:gameId/transactions', requireUser, async (req, res) => {
    const state = await loadOwnGameState(db, req.params.gameId, req.user.id);
    const month = req.query.month === undefined ? state.month : Number(req.query.month);
    if (!Number.isInteger(month) || month < 1 || month > state.month) {
      throw new AppError(400, 'Please choose a month you have played.');
    }
    const rows = await listTransactions(db, state.id, month);
    res.json({ month, months: await listMonths(db, state.id), ...summarise(rows), transactions: rows });
  });

  return router;
}

// One list for the screen, in the shape the shared ChangeList component takes.
const toChanges = ({ moneyChanges, statChanges }) => [
  ...moneyChanges.map(({ target, changeSen, reason }) => ({ target, change: changeSen, reason })),
  ...statChanges.map(({ stat, change, reason }) => ({ target: stat, change, reason })),
];
