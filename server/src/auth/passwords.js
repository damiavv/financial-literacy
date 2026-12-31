import bcrypt from 'bcrypt';

// Never lower this to save time (CLAUDE.md, Security).
const COST = 10;

// bcrypt ignores everything after this many bytes, so longer passwords must be refused.
export const MAX_PASSWORD_BYTES = 72;

export const isPasswordTooLong = (password) => Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES;

export async function hashPassword(password) {
  if (isPasswordTooLong(password)) throw new RangeError(`Passwords can be at most ${MAX_PASSWORD_BYTES} bytes`);
  return bcrypt.hash(password, COST);
}
