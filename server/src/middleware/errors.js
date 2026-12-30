// Throw this for problems the player can understand or fix. The message is shown to them.
export class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'AppError';
    this.status = status;
  }
}

// Drizzle puts the query's values in its error message, which could include emails or
// password hashes. Log the database's own error instead, which has no values in it.
export function describeError(error) {
  if (error?.name === 'DrizzleQueryError' || String(error?.message).startsWith('Failed query')) {
    return `Database error: ${error.cause?.message ?? 'unknown'}`;
  }
  return error?.stack ?? String(error);
}

export function apiNotFound(req, res) {
  res.status(404).json({ error: "We couldn't find what you were looking for." });
}

// Express recognises an error handler by its four parameters.
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  if (error instanceof AppError) return res.status(error.status).json({ error: error.message });
  if (error?.type === 'entity.parse.failed') return res.status(400).json({ error: 'That request was not valid JSON.' });
  if (error?.type === 'entity.too.large') return res.status(413).json({ error: 'That request was too large.' });

  // The query string is left out because it can hold private values.
  console.error(`${req.method} ${req.baseUrl}${req.path} failed:`, describeError(error));
  return res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
}
