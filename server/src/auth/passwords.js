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

let spareHash;

// With no hash (the account does not exist) this still does the same work, so the response time
// does not reveal whether an account is real.
export async function passwordMatches(password, hash) {
  spareHash ??= hashPassword('no account uses this');
  const usable = typeof password === 'string' && !isPasswordTooLong(password);
  const same = await bcrypt.compare(usable ? password : '', hash ?? (await spareHash));
  return Boolean(hash) && usable && same;
}
