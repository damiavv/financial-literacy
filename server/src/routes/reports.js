import { Router } from 'express';
import { MONTHLY_SALARY_SEN } from '../config/economy.js';
import { getGoalProgress } from '../finance/goals.js';
import { listHistory } from '../finance/history.js';
import { toGameView } from '../game/games.js';
import { loadOwnGameState } from '../game/state.js';
import { AppError } from '../middleware/errors.js';
import { buildReport } from '../reports/report.js';

// The yearly and final reports, under /api/games/:gameId: docs/member5-ui.md, sections 4 and 5.
// They only read saved months, so opening one again shows the same report.
// requireUser is the login check. It must set req.user, or refuse the request.
export function reportRoutes({ db, requireUser }) {
  const router = Router({ mergeParams: true });
  const loadGame = (req) => loadOwnGameState(db, req.params.gameId, req.user.id);
  const makeReport = async (type, state) => buildReport(type, {
    records: await listHistory(db, state.id),
    monthlySalary: MONTHLY_SALARY_SEN,
    goal: getGoalProgress(state),
  });

  router.get('/reports/yearly', requireUser, async (req, res) => {
    const state = await loadGame(req);
    if (!toGameView(state).yearlyReportDue) throw new AppError(409, 'Your yearly report is ready after every 12th month.');
    res.json(await makeReport('yearly', state));
  });

  router.get('/reports/final', requireUser, async (req, res) => {
    const state = await loadGame(req);
    if (state.step !== 'finished') throw new AppError(409, 'Your final report is ready once you finish the game.');
    res.json(await makeReport('final', state));
  });

  return router;
}
