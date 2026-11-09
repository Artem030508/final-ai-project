import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import { HttpError } from './errors.js';

export function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [, token] = header.split(' ');
  if (!token) return next(new HttpError(401, 'Missing access token', 'AUTH_REQUIRED'));
  try {
    const payload = jwt.verify(token, config.jwt.accessSecret);
    req.user = { id: payload.sub, role: payload.role, email: payload.email };
    return next();
  } catch {
    return next(new HttpError(401, 'Invalid or expired access token', 'TOKEN_INVALID'));
  }
}

export function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(new HttpError(401, 'Authentication required'));
    if (!roles.includes(req.user.role)) return next(new HttpError(403, 'Forbidden'));
    return next();
  };
}
