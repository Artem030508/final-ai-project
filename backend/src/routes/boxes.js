import { Router } from 'express';
import { pool } from '../db/pool.js';
import { HttpError, asyncHandler } from '../middleware/errors.js';
import { authenticate, authorize } from '../middleware/auth.js';

export const boxRouter = Router();

function parsePositiveInt(value, fallback, name) {
  if (value === undefined || value === '') return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) throw new HttpError(400, `${name} must be a positive integer`);
  return n;
}

function parseIsActiveFilter(value) {
  if (value === undefined || value === '' || value === 'all') return null;
  const v = String(value).toLowerCase();
  if (['1', 'true', 'active'].includes(v)) return 1;
  if (['0', 'false', 'inactive'].includes(v)) return 0;
  throw new HttpError(400, 'isActive must be 1/active or 0/inactive');
}

function normalizeImageUrl(value) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const url = String(value).trim();
  if (!url) return null;
  if (url.length > 1000) throw new HttpError(400, 'imageUrl is too long');
  return url;
}

// GET /api/boxes?q=<name>&isActive=1|0&page=1&limit=10
// Response: { data, total, page, limit, totalPages }
boxRouter.get('/', authenticate, asyncHandler(async (req, res) => {
  const isStaff = ['admin', 'moderator'].includes(req.user.role);
  const q = String(req.query.q ?? req.query.search ?? '').trim();

  const page = parsePositiveInt(req.query.page, 1, 'page');
  const limit = Math.min(parsePositiveInt(req.query.limit, 10, 'limit'), 100);
  const offset = (page - 1) * limit;

  // Non-staff always see only active boxes (existing security rule).
  let activeFilter = parseIsActiveFilter(req.query.isActive);
  if (!isStaff) activeFilter = 1;

  const conditions = [];
  const params = [];
  if (q) {
    conditions.push('name LIKE ?');
    params.push(`%${q}%`);
  }
  if (activeFilter !== null) {
    conditions.push('is_active = ?');
    params.push(activeFilter);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countRows] = await pool.execute(`SELECT COUNT(*) AS total FROM boxes ${where}`, params);
  const total = Number(countRows[0]?.total ?? countRows[0]?.['COUNT(*)'] ?? 0);

  const [rows] = await pool.execute(
    `SELECT * FROM boxes ${where} ORDER BY name ASC, id ASC LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );

  res.json({
    data: rows,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
}));

boxRouter.post('/', authenticate, authorize('admin', 'moderator'), asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  if (!name || !String(name).trim()) throw new HttpError(400, 'name is required');
  const imageUrl = normalizeImageUrl(req.body.imageUrl ?? req.body.image_url) ?? null;
  const [result] = await pool.execute(
    'INSERT INTO boxes (name, description, image_url) VALUES (?, ?, ?)',
    [String(name).trim(), description || null, imageUrl],
  );
  res.status(201).json({ id: result.insertId });
}));

boxRouter.patch('/:id', authenticate, authorize('admin', 'moderator'), asyncHandler(async (req, res) => {
  const id = parsePositiveInt(req.params.id, 0, 'id');
  const [rows] = await pool.execute('SELECT * FROM boxes WHERE id = ?', [id]);
  if (!rows.length) throw new HttpError(404, 'Box not found');
  const cur = rows[0];
  const name = req.body.name ?? cur.name;
  const description = req.body.description ?? cur.description;
  const imageUrlInput = normalizeImageUrl(req.body.imageUrl ?? req.body.image_url);
  const imageUrl = imageUrlInput === undefined ? (cur.image_url ?? null) : imageUrlInput;
  const isActiveRaw = req.body.isActive ?? cur.is_active;
  const isActive = (isActiveRaw === false || isActiveRaw === 0 || isActiveRaw === '0') ? 0 : 1;
  await pool.execute(
    'UPDATE boxes SET name=?, description=?, image_url=?, is_active=? WHERE id=?',
    [name, description, imageUrl, isActive, id],
  );
  res.json({ id });
}));
