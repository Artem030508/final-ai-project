import { Router } from 'express';
import { pool } from '../db/pool.js';
import { asyncHandler, HttpError } from '../middleware/errors.js';
import { authenticate, authorize } from '../middleware/auth.js';

export const userRouter = Router();
userRouter.use(authenticate, authorize('admin'));

userRouter.get('/', asyncHandler(async (req, res) => {
  const [rows] = await pool.execute('SELECT id, name, email, role, created_at FROM users ORDER BY id DESC LIMIT 200');
  res.json(rows);
}));

userRouter.patch('/:id/role', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Invalid user id');
  const { role } = req.body;
  if (!['admin', 'moderator', 'user'].includes(role)) throw new HttpError(400, 'Invalid role');
  if (String(id) === String(req.user.id) && role !== 'admin') throw new HttpError(400, 'Admin cannot demote self');
  const [result] = await pool.execute('UPDATE users SET role = ? WHERE id = ?', [role, id]);
  if (!result.affectedRows) throw new HttpError(404, 'User not found');
  res.json({ id, role });
}));
