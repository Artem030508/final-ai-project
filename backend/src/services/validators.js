import { HttpError } from '../middleware/errors.js';

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function assertString(value, field, { required = false, min = 0, max = Infinity, trim = true } = {}) {
  if (value === undefined || value === null) {
    if (required) throw new HttpError(400, `Field "${field}" is required`);
    return undefined;
  }
  if (typeof value !== 'string') throw new HttpError(400, `Field "${field}" must be a string`);
  const v = trim ? value.trim() : value;
  const effectiveMin = required ? Math.max(min, 1) : min;
  if (required && v.length < effectiveMin) throw new HttpError(400, `Field "${field}" is required`);
  if (v.length > max) throw new HttpError(400, `Field "${field}" is too long`);
  return v;
}

function assertNumber(value, field) {
  if (typeof value !== 'number' && typeof value !== 'string') {
    throw new HttpError(400, `Field "${field}" must be a number`);
  }
  const n = Number(value);
  if (!Number.isFinite(n)) throw new HttpError(400, `Field "${field}" must be a number`);
  return n;
}

export function validateBookingCreate(body) {
  if (!isPlainObject(body)) throw new HttpError(400, 'Body is required');
  // endAt is not accepted from the client: the server computes it as
  // startAt + duration_min of the chosen service (see bookingService).
  const required = ['boxId', 'serviceId', 'carInfo', 'startAt'];
  for (const f of required) {
    if (body[f] === undefined || body[f] === null || body[f] === '') {
      throw new HttpError(400, `Field "${f}" is required`);
    }
  }
  assertString(body.carInfo, 'carInfo', { required: true, max: 255 });
  if (body.notes !== undefined && body.notes !== null) assertString(body.notes, 'notes', { max: 2000 });
  const start = new Date(body.startAt);
  if (Number.isNaN(start.getTime())) {
    throw new HttpError(400, 'Invalid startAt');
  }
}

export function validateAuth(body, type) {
  if (!isPlainObject(body)) throw new HttpError(400, 'Body is required');
  if (type === 'register') {
    const name = assertString(body.name, 'name', { required: true, max: 120 });
    const email = assertString(body.email, 'email', { required: true, max: 190 });
    const password = assertString(body.password, 'password', { required: true, trim: false });
    if (password.length < 6 || password.length > 128) throw new HttpError(400, 'Password must be 6..128 characters');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Invalid email format');
    if (!name) throw new HttpError(400, 'Field "name" is required');
  }
  if (type === 'login') {
    assertString(body.email, 'email', { required: true, max: 190 });
    assertString(body.password, 'password', { required: true, trim: false });
  }
  if (type === 'refresh') {
    assertString(body.refreshToken, 'refreshToken', { required: true, trim: false });
  }
}

export function validateServiceCreate(body) {
  if (!isPlainObject(body)) throw new HttpError(400, 'Body is required');
  const name = assertString(body.name, 'name', { required: true, max: 150 });
  const description = body.description === undefined || body.description === null ? null : assertString(body.description, 'description', { max: 2000 });
  if (body.durationMin === undefined || body.durationMin === null || body.durationMin === '') {
    throw new HttpError(400, 'Field "durationMin" is required');
  }
  const durationMin = assertNumber(body.durationMin, 'durationMin');
  if (!Number.isInteger(durationMin) || durationMin <= 0) throw new HttpError(400, 'durationMin must be a positive integer');
  const price = body.price === undefined || body.price === null || body.price === '' ? 0 : assertNumber(body.price, 'price');
  if (price < 0) throw new HttpError(400, 'price must be non-negative');
  return { name, description, durationMin, price };
}

function parseIsActiveValue(value, field = 'isActive') {
  if (value === true || value === 1 || value === '1' || value === 'true') return 1;
  if (value === false || value === 0 || value === '0' || value === 'false') return 0;
  throw new HttpError(400, `${field} must be 0/1 or boolean`);
}

export function validateServicePatch(body) {
  if (!isPlainObject(body)) throw new HttpError(400, 'Body is required');
  const out = {};
  if (body.name !== undefined) out.name = assertString(body.name, 'name', { required: true, max: 150 });
  if (body.description !== undefined) out.description = body.description === null ? null : assertString(body.description, 'description', { max: 2000 });
  if (body.durationMin !== undefined) {
    const durationMin = assertNumber(body.durationMin, 'durationMin');
    if (!Number.isInteger(durationMin) || durationMin <= 0) throw new HttpError(400, 'durationMin must be a positive integer');
    out.durationMin = durationMin;
  }
  if (body.price !== undefined) {
    const price = assertNumber(body.price, 'price');
    if (price < 0) throw new HttpError(400, 'price must be non-negative');
    out.price = price;
  }
  if (body.isActive !== undefined) out.isActive = parseIsActiveValue(body.isActive);
  return out;
}

export function validateBoxCreate(body) {
  if (!isPlainObject(body)) throw new HttpError(400, 'Body is required');
  const name = assertString(body.name, 'name', { required: true, max: 100 });
  const description = body.description === undefined || body.description === null ? null : assertString(body.description, 'description', { max: 2000 });
  return { name, description };
}

export function validateBoxPatch(body) {
  if (!isPlainObject(body)) throw new HttpError(400, 'Body is required');
  const out = {};
  if (body.name !== undefined) out.name = assertString(body.name, 'name', { required: true, max: 100 });
  if (body.description !== undefined) out.description = body.description === null ? null : assertString(body.description, 'description', { max: 2000 });
  if (body.isActive !== undefined) out.isActive = parseIsActiveValue(body.isActive);
  return out;
}

export function parseReportDates(query) {
  const dateFrom = query.dateFrom ?? '1970-01-01';
  const dateTo = query.dateTo ?? '2999-01-01';
  for (const [value, field] of [[dateFrom, 'dateFrom'], [dateTo, 'dateTo']]) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value)) || Number.isNaN(Date.parse(`${value}T00:00:00Z`))) {
      throw new HttpError(400, `${field} must be YYYY-MM-DD`);
    }
  }
  if (new Date(dateTo) <= new Date(dateFrom)) throw new HttpError(400, 'dateTo must be after dateFrom');
  return { dateFrom: String(dateFrom), dateTo: String(dateTo) };
}
