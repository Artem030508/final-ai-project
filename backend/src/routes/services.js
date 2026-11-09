import { Router } from 'express';
import { pool } from '../db/pool.js';
import { HttpError, asyncHandler } from '../middleware/errors.js';
import { authenticate, authorize } from '../middleware/auth.js';

export const serviceRouter = Router();

serviceRouter.get('/', authenticate, asyncHandler(async (req, res) => {
  const isStaff = ['admin', 'moderator'].includes(req.user.role);
  const where = isStaff ? '' : 'WHERE is_active = 1';
  const [rows] = await pool.execute(`SELECT * FROM services ${where} ORDER BY name`);
  res.json(rows);
}));

serviceRouter.post('/', authenticate, authorize('admin', 'moderator'), asyncHandler(async (req, res) => {
  const { name, description, durationMin, price } = req.body;
  if (!name || !durationMin) throw new HttpError(400, 'name and durationMin are required');
  const [result] = await pool.execute(
    'INSERT INTO services (name, description, duration_min, price) VALUES (?, ?, ?, ?)',
    [name, description || null, Number(durationMin), Number(price || 0)],
  );
  res.status(201).json({ id: result.insertId });
}));

serviceRouter.patch('/:id', authenticate, authorize('admin', 'moderator'), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const [rows] = await pool.execute('SELECT * FROM services WHERE id = ?', [id]);
  if (!rows.length) throw new HttpError(404, 'Service not found');
  const cur = rows[0];
  const name = req.body.name ?? cur.name;
  const description = req.body.description ?? cur.description;
  const durationMin = req.body.durationMin ?? cur.duration_min;
  const price = req.body.price ?? cur.price;
  const isActive = req.body.isActive ?? cur.is_active;
  await pool.execute(
    'UPDATE services SET name=?, description=?, duration_min=?, price=?, is_active=? WHERE id=?',
    [name, description, durationMin, price, isActive ? 1 : 0, id],
  );
  res.json({ id: Number(id) });
}));
