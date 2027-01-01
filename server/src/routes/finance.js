import { Router } from 'express';
import { getFinanceOverview } from '../finance/overview.js';
import { loadOwnGameState } from '../game/state.js';

// The finance routes, under /api/games/:gameId/finance: docs/member3-interface.md, section 7.
// requireUser is the login check. It must set req.user, or refuse the request.
export function financeRoutes({ db, requireUser }) {
  const router = Router({ mergeParams: true });

  router.get('/', requireUser, async (req, res) => {
    res.json(getFinanceOverview(await loadOwnGameState(db, req.params.gameId, req.user.id)));
  });

  return router;
}
