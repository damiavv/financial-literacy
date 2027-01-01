import { fileURLToPath } from 'node:url';

const LOCAL_DATABASE = `file:${fileURLToPath(new URL('../../local.db', import.meta.url)).replaceAll('\\', '/')}`;

function wholeNumber(name, value, fallback, max) {
  if (value === undefined || value === '') return fallback;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0 || number > max) {
    throw new Error(`${name} must be a whole number from 0 to ${max}`);
  }
  return number;
}

export function loadEnv(source = process.env) {
  const isProduction = source.NODE_ENV === 'production';

  // Render's disk is wiped on every restart, so production must never fall back to a local file.
  if (isProduction && (!source.TURSO_DATABASE_URL || !source.TURSO_AUTH_TOKEN)) {
    throw new Error('TURSO_DATABASE_URL and TURSO_AUTH_TOKEN are required in production');
  }

  // Reset links start with this. It is never taken from the request, which could be faked.
  if (isProduction && !source.APP_URL?.startsWith('https://')) {
    throw new Error('APP_URL is required in production and must start with https://');
  }

  return {
    isProduction,
    appUrl: (source.APP_URL || 'http://localhost:5173').replace(/\/+$/, ''),
    port: wholeNumber('PORT', source.PORT, 3000, 65535),
    databaseUrl: source.TURSO_DATABASE_URL || LOCAL_DATABASE,
    databaseAuthToken: source.TURSO_AUTH_TOKEN || undefined,
    brevoApiKey: source.BREVO_API_KEY || undefined,
    emailFrom: source.EMAIL_FROM || undefined,
    trustProxyHops: wholeNumber('TRUST_PROXY_HOPS', source.TRUST_PROXY_HOPS, isProduction ? 1 : 0, 10),
  };
}
