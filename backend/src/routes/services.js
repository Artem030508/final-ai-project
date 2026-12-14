import { Router } from 'express';
import { pool } from '../db/pool.js';
import { HttpError, asyncHandler } from '../middleware/errors.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateServiceCreate, validateServicePatch } from '../services/validators.js';
import { parseId } from '../services/validate.js';

export const serviceRouter = Router();

serviceRouter.get('/', authenticate, asyncHandler(async (req, res) => {
  const isStaff = ['admin', 'moderator'].includes(req.user.role);
  const where = isStaff ? '' : 'WHERE is_active = 1';
  const [rows] = await pool.execute(`SELECT * FROM services ${where} ORDER BY name`);
  res.json(rows);
}));

serviceRouter.post('/', authenticate, authorize('admin', 'moderator'), asyncHandler(async (req, res) => {
  const { name, description, durationMin, price } = validateServiceCreate(req.body);
  const [result] = await pool.execute(
    'INSERT INTO services (name, description, duration_min, price) VALUES (?, ?, ?, ?)',
    [name, description, durationMin, price],
  );
  res.status(201).json({ id: result.insertId });
}));

serviceRouter.patch('/:id', authenticate, authorize('admin', 'moderator'), asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'id');
  const patch = validateServicePatch(req.body);
  const [rows] = await pool.execute('SELECT * FROM services WHERE id = ?', [id]);
  if (!rows.length) throw new HttpError(404, 'Service not found');
  const cur = rows[0];
  const name = patch.name ?? cur.name;
  const description = patch.description !== undefined ? patch.description : cur.description;
  const durationMin = patch.durationMin ?? cur.duration_min;
  const price = patch.price ?? cur.price;
  const isActive = patch.isActive !== undefined ? patch.isActive : (cur.is_active ? 1 : 0);
  await pool.execute(
    'UPDATE services SET name=?, description=?, duration_min=?, price=?, is_active=? WHERE id=?',
    [name, description, durationMin, price, isActive, id],
  );
  res.json({ id });
}));
