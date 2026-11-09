import { Router } from 'express';
import { pool } from '../db/pool.js';
import { HttpError, asyncHandler } from '../middleware/errors.js';
import { authenticate, authorize } from '../middleware/auth.js';

export const boxRouter = Router();

boxRouter.get('/', authenticate, asyncHandler(async (req, res) => {
  const isStaff = ['admin', 'moderator'].includes(req.user.role);
  const where = isStaff ? '' : 'WHERE is_active = 1';
  const [rows] = await pool.execute(`SELECT * FROM boxes ${where} ORDER BY name`);
  res.json(rows);
}));

boxRouter.post('/', authenticate, authorize('admin', 'moderator'), asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  if (!name) throw new HttpError(400, 'name is required');
  const [result] = await pool.execute('INSERT INTO boxes (name, description) VALUES (?, ?)', [name, description || null]);
  res.status(201).json({ id: result.insertId });
}));

boxRouter.patch('/:id', authenticate, authorize('admin', 'moderator'), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const [rows] = await pool.execute('SELECT * FROM boxes WHERE id = ?', [id]);
  if (!rows.length) throw new HttpError(404, 'Box not found');
  const cur = rows[0];
  const name = req.body.name ?? cur.name;
  const description = req.body.description ?? cur.description;
  const isActive = req.body.isActive ?? cur.is_active;
  await pool.execute('UPDATE boxes SET name=?, description=?, is_active=? WHERE id=?', [name, description, isActive ? 1 : 0, id]);
  res.json({ id: Number(id) });
}));
