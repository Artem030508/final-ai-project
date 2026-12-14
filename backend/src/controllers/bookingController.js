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

  // Status change + audit row are written in ONE transaction:
  // either both are stored or neither is.
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.execute(`SELECT id, status FROM bookings WHERE id = ?${ownerScope}`, params);
    if (!rows.length) throw new HttpError(404, 'Booking not found');

    const current = rows[0].status;
    if (!canTransition(current, next)) {
      throw new HttpError(409, `Invalid status transition: ${current} -> ${next}`, 'INVALID_TRANSITION');
    }
    await conn.execute('UPDATE bookings SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [next, id]);
    await conn.execute(
      'INSERT INTO booking_status_history (booking_id, actor_user_id, old_status, new_status) VALUES (?, ?, ?, ?)',
      [id, req.user.id, current, next],
    );
    await conn.commit();
  } catch (err) {
    try { await conn.rollback(); } catch {}
    throw err;
  } finally {
    conn.release();
  }
  res.json({ id: Number(id), status: next });
}

// Admin-only audit journal of booking status changes (who / when / what).
export async function listStatusHistory(req, res) {
  let limit = 100;
  if (req.query.limit !== undefined) {
    limit = Number(req.query.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 500) throw new HttpError(400, 'limit must be an integer 1..500');
  }
  const params = [];
  let where = '';
  if (req.query.bookingId) {
    where = 'WHERE h.booking_id = ?';
    params.push(parseId(req.query.bookingId, 'bookingId'));
  }
  const [rows] = await pool.execute(
    `SELECT h.id, h.booking_id, h.old_status, h.new_status, h.created_at,
            actor.name AS actor_name, actor.email AS actor_email, actor.role AS actor_role,
            b.car_info, b.start_at, bx.name AS box_name, s.name AS service_name,
            owner.name AS owner_name
     FROM booking_status_history h
     JOIN users actor ON actor.id = h.actor_user_id
     JOIN bookings b ON b.id = h.booking_id
     JOIN boxes bx ON bx.id = b.box_id
     JOIN services s ON s.id = b.service_id
     JOIN users owner ON owner.id = b.user_id
     ${where}
     ORDER BY h.id DESC
     LIMIT ?`,
    [...params, limit],
  );
  res.json(rows);
}
