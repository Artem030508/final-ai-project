import { pool } from '../db/pool.js';
import { HttpError } from '../middleware/errors.js';
import { canTransition } from '../services/statusMachine.js';
import { createBookingSafe } from '../services/bookingService.js';
import { validateBookingCreate } from '../services/validators.js';
import { parseId } from '../services/validate.js';

const STATUSES = ['created', 'confirmed', 'in_progress', 'completed', 'cancelled'];

export async function listBookings(req, res) {
  const isStaff = ['admin', 'moderator'].includes(req.user.role);
  // IDOR protection: non-staff users are always scoped to their own records.
  const params = [];
  let where = 'WHERE 1=1';
  if (!isStaff) {
    where += ' AND b.user_id = ?';
    params.push(req.user.id);
  } else if (req.query.userId) {
    where += ' AND b.user_id = ?';
    params.push(parseId(req.query.userId, 'userId'));
  }
  if (req.query.boxId) { where += ' AND b.box_id = ?'; params.push(parseId(req.query.boxId, 'boxId')); }
  if (req.query.status) {
    if (!STATUSES.includes(req.query.status)) throw new HttpError(400, 'Invalid status filter');
    where += ' AND b.status = ?'; params.push(req.query.status);
  }
  if (req.query.dateFrom) { where += ' AND b.start_at >= ?'; params.push(req.query.dateFrom); }
  if (req.query.dateTo) { where += ' AND b.start_at < ?'; params.push(req.query.dateTo); }

  const [rows] = await pool.execute(
    `SELECT b.*, s.name AS service_name, bx.name AS box_name, u.name AS user_name, u.email AS user_email
     FROM bookings b
     JOIN services s ON s.id = b.service_id
     JOIN boxes bx ON bx.id = b.box_id
     JOIN users u ON u.id = b.user_id
     ${where}
     ORDER BY b.start_at DESC
     LIMIT 200`,
    params,
  );
  res.json(rows);
}

export async function getBooking(req, res) {
  const isStaff = ['admin', 'moderator'].includes(req.user.role);
  const params = [parseId(req.params.id, 'id')];
  let ownerScope = '';
  // IDOR protection: user can only read their own booking.
  if (!isStaff) { ownerScope = ' AND b.user_id = ?'; params.push(req.user.id); }
  const [rows] = await pool.execute(
    `SELECT b.*, s.name AS service_name, bx.name AS box_name, u.name AS user_name, u.email AS user_email
     FROM bookings b
     JOIN services s ON s.id = b.service_id
     JOIN boxes bx ON bx.id = b.box_id
     JOIN users u ON u.id = b.user_id
     WHERE b.id = ?${ownerScope}
     LIMIT 1`,
    params,
  );
  if (!rows.length) throw new HttpError(404, 'Booking not found');
  res.json(rows[0]);
}

export async function createBooking(req, res) {
  // userId is taken from JWT, never from request body.
  validateBookingCreate(req.body);
  const result = await createBookingSafe({
    userId: req.user.id,
    boxId: req.body.boxId,
    serviceId: req.body.serviceId,
    carInfo: req.body.carInfo,
    startAt: req.body.startAt,
    notes: req.body.notes,
  });
  res.status(201).json(result);
}

export async function changeStatus(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Invalid booking id');
  const { status: next } = req.body;
  if (!next) throw new HttpError(400, 'status is required');
  const isStaff = ['admin', 'moderator'].includes(req.user.role);

  // Non-staff users may only cancel their own bookings.
  if (!isStaff && next !== 'cancelled') {
    throw new HttpError(403, 'Users can only cancel their own bookings');
  }

  const params = [id];
  let ownerScope = '';
  if (!isStaff) { ownerScope = ' AND user_id = ?'; params.push(req.user.id); }
  const [rows] = await pool.execute(`SELECT id, status FROM bookings WHERE id = ?${ownerScope}`, params);
  if (!rows.length) throw new HttpError(404, 'Booking not found');

  const current = rows[0].status;
  if (!canTransition(current, next)) {
    throw new HttpError(409, `Invalid status transition: ${current} -> ${next}`, 'INVALID_TRANSITION');
  }
  await pool.execute('UPDATE bookings SET status = ? WHERE id = ?', [next, id]);
  res.json({ id: Number(id), status: next });
}
