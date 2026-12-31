import { Router } from 'express';
import { createEvent, deleteEvent, EventValidationError, getEvent, listEvents, updateEvent } from '../events/admin.js';
import { AppError } from '../middleware/errors.js';

// Admin event management: docs/member4-events.md, section 5.
// requireUser is the login check. It must set req.user to { id, role }, or refuse the request.
export function adminEventRoutes({ db, requireUser }) {
  const router = Router();
  router.use(requireUser, requireAdmin);

  router.get('/', async (req, res) => {
    res.json({ events: await listEvents(db) });
  });

  router.get('/:eventId', async (req, res) => {
    res.json(await getEvent(db, eventIdFrom(req)));
  });

  router.post('/', async (req, res) => {
    res.status(201).json(await createEvent(db, req.body));
  });

  router.put('/:eventId', async (req, res) => {
    res.json(await updateEvent(db, eventIdFrom(req), req.body));
  });

  router.delete('/:eventId', async (req, res) => {
    res.json(await deleteEvent(db, eventIdFrom(req)));
  });

  // Sends every problem with its field, so the admin screen can show them all at once.
  // Other errors go on to the shared error handler.
  router.use((error, req, res, next) => {
    if (!(error instanceof EventValidationError)) return next(error);
    return res.status(error.status).json({ error: error.message, problems: error.problems });
  });

  return router;
}

function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') throw new AppError(403, 'Only admins can manage life events.');
  next();
}

// A wrong id gets the same "not found" as a missing event.
function eventIdFrom(req) {
  const id = Number(req.params.eventId);
  if (!Number.isSafeInteger(id) || id < 1) throw new AppError(404, "We couldn't find that event.");
  return id;
}
