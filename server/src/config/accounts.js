const MINUTE = 60;
const HOUR = 60 * MINUTE;

// Times are in seconds.
export const ACCOUNT_CONFIG = {
  passwordMinLength: 8, // TODO: placeholder, not decided by the team
  usernamePattern: /^[a-z0-9_]{3,20}$/, // TODO: placeholder, not decided by the team
  emailMaxLength: 254,
  sessionSeconds: 2 * HOUR, // without activity
  sessionRefreshSeconds: MINUTE, // saves new activity at most this often, to keep requests fast
  loginLimit: { max: 5, windowSeconds: 15 * MINUTE },
  resetLimit: { max: 3, windowSeconds: HOUR },
  resetLinkSeconds: 30 * MINUTE,
};
