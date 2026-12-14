import 'dotenv/config';

const accessSecret = process.env.JWT_ACCESS_SECRET || 'dev-access-secret';
const refreshSecret = process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret';

function isWeakSecret(value) {
  return !value || value.length < 32 || /dev-|dev_|change_me|replace_with|secret$/i.test(value);
}

// Audit 2026-12-14: known/default JWT secrets must never be usable in production.
if (process.env.NODE_ENV === 'production' && (isWeakSecret(accessSecret) || isWeakSecret(refreshSecret) || accessSecret === refreshSecret)) {
  throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be distinct secrets of at least 32 characters in production');
}

export const config = {
  port: Number(process.env.PORT || 4000),
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'autoservice',
  },
  jwt: {
    accessSecret,
    refreshSecret,
    accessExpires: process.env.JWT_ACCESS_EXPIRES || '15m',
    refreshExpires: process.env.JWT_REFRESH_EXPIRES || '7d',
  },
};
