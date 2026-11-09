import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../db/pool.js';
import { config } from '../config/index.js';
import { HttpError } from '../middleware/errors.js';

function signAccess(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, email: user.email },
    config.jwt.accessSecret,
    { expiresIn: config.jwt.accessExpires },
  );
}

function signRefresh(user) {
  const jti = crypto.randomBytes(16).toString('hex');
  const token = jwt.sign(
    { sub: user.id, jti },
    config.jwt.refreshSecret,
    { expiresIn: config.jwt.refreshExpires },
  );
  return { token, jti };
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function parseExpiry(expiresIn) {
  // Supports simple forms like "7d", "15m", "1h". Defaults to 7 days.
  const m = /^(\d+)([smhd])$/.exec(String(expiresIn));
  if (!m) return 7 * 24 * 60 * 60 * 1000;
  const n = Number(m[1]);
  const mult = { s: 1000, m: 60000, h: 3600000, d: 86400000 }[m[2]];
  return n * mult;
}

async function storeRefresh(userId, token, replacedBy = null) {
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + parseExpiry(config.jwt.refreshExpires));
  // Format for SQLite DATETIME
  const pad = (x) => String(x).padStart(2, '0');
  const expiresAtStr = `${expiresAt.getFullYear()}-${pad(expiresAt.getMonth()+1)}-${pad(expiresAt.getDate())} ${pad(expiresAt.getHours())}:${pad(expiresAt.getMinutes())}:${pad(expiresAt.getSeconds())}`;
  await pool.execute(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at, replaced_by)
     VALUES (?, ?, ?, ?)`,
    [userId, tokenHash, expiresAtStr, replacedBy],
  );
}

export async function register({ name, email, password }) {
  if (!name || !email || !password) throw new HttpError(400, 'name, email, password are required');
  if (String(password).length < 6) throw new HttpError(400, 'Password must be at least 6 characters');
  const [existing] = await pool.execute('SELECT id FROM users WHERE email = ?', [email.toLowerCase()]);
  if (existing.length) throw new HttpError(409, 'Email already registered', 'EMAIL_EXISTS');
  const passwordHash = await bcrypt.hash(password, 10);
  const [result] = await pool.execute(
    'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
    [name.trim(), email.toLowerCase().trim(), passwordHash, 'user'],
  );
  const user = { id: result.insertId, name: name.trim(), email: email.toLowerCase().trim(), role: 'user' };
  return issueTokens(user);
}

export async function login({ email, password }) {
  if (!email || !password) throw new HttpError(400, 'email and password are required');
  const [rows] = await pool.execute('SELECT id, name, email, password_hash, role FROM users WHERE email = ?', [email.toLowerCase()]);
  if (!rows.length) throw new HttpError(401, 'Invalid credentials', 'INVALID_CREDENTIALS');
  const user = rows[0];
  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) throw new HttpError(401, 'Invalid credentials', 'INVALID_CREDENTIALS');
  return issueTokens({ id: user.id, name: user.name, email: user.email, role: user.role });
}

async function issueTokens(user) {
  const accessToken = signAccess(user);
  const { token: refreshToken } = signRefresh(user);
  await storeRefresh(user.id, refreshToken);
  return { accessToken, refreshToken, user: { id: user.id, name: user.name, email: user.email, role: user.role } };
}

export async function refresh(refreshToken) {
  if (!refreshToken) throw new HttpError(400, 'refreshToken is required');
  let payload;
  try {
    payload = jwt.verify(refreshToken, config.jwt.refreshSecret);
  } catch {
    throw new HttpError(401, 'Invalid or expired refresh token', 'REFRESH_INVALID');
  }
  const tokenHash = hashToken(refreshToken);
  const [rows] = await pool.execute(
    `SELECT id, user_id, expires_at, revoked_at FROM refresh_tokens
     WHERE token_hash = ? LIMIT 1`,
    [tokenHash],
  );
  if (!rows.length) throw new HttpError(401, 'Refresh token not recognized', 'REFRESH_INVALID');
  const row = rows[0];
  if (row.revoked_at || new Date(row.expires_at) <= new Date()) {
    throw new HttpError(401, 'Refresh token revoked or expired', 'REFRESH_INVALID');
  }

  const [users] = await pool.execute('SELECT id, name, email, role FROM users WHERE id = ?', [row.user_id]);
  if (!users.length) throw new HttpError(401, 'User not found', 'REFRESH_INVALID');
  const user = users[0];

  // Rotate: revoke old token and issue a new one (server-side tracking).
  const { token: newRefresh } = signRefresh(user);
  const newHash = hashToken(newRefresh);
  const now = new Date();
  const pad = (x)=>String(x).padStart(2,'0');
  const nowStr = `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  await pool.execute('UPDATE refresh_tokens SET revoked_at = ?, replaced_by = ? WHERE id = ?', [nowStr, newHash, row.id]);
  await storeRefresh(user.id, newRefresh);
  const accessToken = signAccess(user);
  return { accessToken, refreshToken: newRefresh, user: { id: user.id, name: user.name, email: user.email, role: user.role } };
}

export async function logout(refreshToken) {
  if (!refreshToken) return;
  const tokenHash = hashToken(refreshToken);
  const now = new Date();
  const pad = (x)=>String(x).padStart(2,'0');
  const nowStr = `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  await pool.execute('UPDATE refresh_tokens SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL', [nowStr, tokenHash]);
}
