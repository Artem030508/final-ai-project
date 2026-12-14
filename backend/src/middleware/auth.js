import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { pool } from '../db/pool.js';
import { HttpError } from './errors.js';

export async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return next(new HttpError(401, 'Missing access token', 'AUTH_REQUIRED'));
  let payload;
  try {
    payload = jwt.verify(token, config.jwt.accessSecret);
  } catch {
    return next(new HttpError(401, 'Invalid or expired access token', 'TOKEN_INVALID'));
  }
  try {
    // Security decision (audit 2026-12-14): do not trust role/email from JWT alone.
    // Re-read the current user from DB so demotion/deletion takes effect immediately,
    // instead of waiting for the access token to expire.
    const [rows] = await pool.execute('SELECT id, email, role FROM users WHERE id = ?', [payload.sub]);
    if (!rows.length) return next(new HttpError(401, 'User no longer exists', 'TOKEN_INVALID'));
    req.user = { id: rows[0].id, role: rows[0].role, email: rows[0].email };
    return next();
  } catch (err) {
    return next(err);
  }
}

export function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(new HttpError(401, 'Authentication required'));
    if (!roles.includes(req.user.role)) return next(new HttpError(403, 'Forbidden'));
    return next();
  };
}
