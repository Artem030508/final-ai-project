import { HttpError } from '../middleware/errors.js';

export function validateBookingCreate(body) {
  if (!body) throw new HttpError(400, 'Body is required');
  const required = ['boxId', 'serviceId', 'carInfo', 'startAt', 'endAt'];
  for (const f of required) {
    if (body[f] === undefined || body[f] === null || body[f] === '') {
      throw new HttpError(400, `Field "${f}" is required`);
    }
  }
  const start = new Date(body.startAt);
  const end = new Date(body.endAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new HttpError(400, 'Invalid startAt or endAt');
  }
  if (end <= start) throw new HttpError(400, 'endAt must be after startAt');
  if (String(body.carInfo).length > 255) throw new HttpError(400, 'carInfo is too long');
}

export function validateAuth(body, type) {
  if (!body) throw new HttpError(400, 'Body is required');
  if (type === 'register') {
    if (!body.name || !body.email || !body.password) throw new HttpError(400, 'name, email, password are required');
    if (String(body.password).length < 6) throw new HttpError(400, 'Password must be at least 6 characters');
  }
  if (type === 'login') {
    if (!body.email || !body.password) throw new HttpError(400, 'email and password are required');
  }
  if (type === 'refresh') {
    if (!body.refreshToken) throw new HttpError(400, 'refreshToken is required');
  }
}
