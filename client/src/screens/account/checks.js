// Quick checks while typing. The server checks everything again, and its answer is the one that counts.
export const PASSWORD_HINT = 'At least 8 characters.';

export const required = (name) => (value) => (value ? null : `Please enter your ${name}.`);

export const checkUsername = (value) => (/^[a-z0-9_]{3,20}$/i.test(value.trim()) ? null : 'Use 3 to 20 letters, numbers or underscores.');

export const checkEmail = (value) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? null : 'Please enter a valid email address.');

export function checkNewPassword(value) {
  if (value.length < 8) return 'Use at least 8 characters.';
  // The limit is in bytes: some letters and all emoji take more than one.
  return new TextEncoder().encode(value).length > 72 ? 'That password is too long. Please use a shorter one.' : null;
}

export const checkRepeat = (field) => (value, values) => (value === values[field] ? null : "The two passwords don't match.");
