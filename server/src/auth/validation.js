import { ACCOUNT_CONFIG as config } from '../config/accounts.js';
import { AppError } from '../middleware/errors.js';
import { isPasswordTooLong, MAX_PASSWORD_BYTES } from './passwords.js';

const clean = (value) => (typeof value === 'string' ? value.trim().toLowerCase() : '');

/** Usernames and emails are stored in lowercase, so "Ali" and "ali" are the same account. */
export const normaliseUsername = clean;
export const normaliseEmail = clean;

export function checkUsername(value) {
  const username = normaliseUsername(value);
  if (!config.usernamePattern.test(username)) {
    throw new AppError(400, 'Usernames need 3 to 20 letters, numbers or underscores.');
  }
  return username;
}

export const isEmail = (email) => email.length <= config.emailMaxLength && /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email);

export function checkEmail(value) {
  const email = normaliseEmail(value);
  if (!isEmail(email)) throw new AppError(400, 'Please enter a valid email address.');
  return email;
}

export function checkNewPassword(value) {
  if (typeof value !== 'string' || value.length < config.passwordMinLength) {
    throw new AppError(400, `Passwords need at least ${config.passwordMinLength} characters.`);
  }
  if (isPasswordTooLong(value)) {
    throw new AppError(400, `That password is too long. Please keep it within ${MAX_PASSWORD_BYTES} bytes.`);
  }
  return value;
}
