import { eq } from 'drizzle-orm';
import { Router } from 'express';
import { savingsGoals } from '../db/schema.js';
import { validateGoal } from '../finance/goals.js';
import { listHistory } from '../finance/history.js';
import { sellInvestment } from '../finance/investments.js';
import { getFinanceOverview } from '../finance/overview.js';
import { loadOwnGameState } from '../game/state.js';
import { applyEffects } from '../game/update.js';
import { AppError } from '../middleware/errors.js';

// The finance routes, under /api/games/:gameId: docs/member3-interface.md, section 7.
// Investments are bought in Member 2's budget, and loans come from Member 4's events.
// requireUser is the login check. It must set req.user, or refuse the request.
export function financeRoutes({ db, requireUser }) {
  const router = Router({ mergeParams: true });
  const loadGame = (tx, req) => loadOwnGameState(tx, req.params.gameId, req.user.id);

  router.get('/finance', requireUser, async (req, res) => {
    res.json(getFinanceOverview(await loadGame(db, req)));
  });

  router.get('/finance/history', requireUser, async (req, res) => {
    const { id } = await loadGame(db, req);
    res.json({ records: await listHistory(db, id) });
  });

  // Changes the goal the player is saving for, or sets a new one if there is none.
  router.put('/finance/goal', requireUser, async (req, res) => {
    const target = req.body?.target;
    const state = await db.transaction(async (tx) => {
      const game = await loadGame(tx, req);
      const { allowed, reason } = validateGoal(game, target);
      if (!allowed) throw new AppError(game.step === 'budget' ? 400 : 409, reason);

      const current = game.goals.find(({ monthReached }) => monthReached === null);
      if (current) await tx.update(savingsGoals).set({ targetSen: target }).where(eq(savingsGoals.id, current.id));
      else await tx.insert(savingsGoals).values({ gameId: game.id, targetSen: target, monthSet: game.month });
      return loadGame(tx, req);
    });
    res.json(getFinanceOverview(state));
  });

  router.post('/investments/:investmentId/sell', requireUser, async (req, res) => {
    const result = await db.transaction(async (tx) => {
      const game = await loadGame(tx, req);
      return applyEffects(tx, game.id, [sellInvestment(game, Number(req.params.investmentId))]);
    });
    res.json({
      finance: getFinanceOverview(result.state),
      changes: [
        ...result.moneyChanges.map(({ target, changeSen, reason }) => ({ target, change: changeSen, reason })),
        ...result.statChanges.map(({ stat, change, reason }) => ({ target: stat, change, reason })),
      ],
      goalReached: result.goalReached,
    });
  });

  return router;
}
