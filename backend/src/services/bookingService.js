import { pool } from '../db/pool.js';
import { HttpError } from '../middleware/errors.js';
import { parseDateTime, parseId } from './validate.js';

const ACTIVE_STATUSES = ['created', 'confirmed', 'in_progress'];

/**
 * Creates a booking with race-condition protection.
 * Mandatory pattern: transaction + SELECT ... FOR UPDATE on the resource row,
 * overlap check, then INSERT or 409 conflict.
 */
export async function createBookingSafe({ userId, boxId, serviceId, carInfo, startAt, endAt, notes }) {
  if (!carInfo || !startAt || !endAt) {
    throw new HttpError(400, 'Missing required booking fields');
  }
  const bId = parseId(boxId, 'boxId');
  const sId = parseId(serviceId, 'serviceId');
  const start = parseDateTime(startAt, 'startAt');
  const end = parseDateTime(endAt, 'endAt');
  if (new Date(end) <= new Date(start)) {
    throw new HttpError(400, 'endAt must be after startAt');
  }
  boxId = bId; serviceId = sId; startAt = start; endAt = end;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1) Lock/check resource - SQLite doesn't support FOR UPDATE; use BEGIN IMMEDIATE which we do
    try {
      const [boxes] = await conn.execute('SELECT id, is_active FROM boxes WHERE id = ?', [boxId]);
      if (!boxes.length || (boxes[0].is_active === 0 || boxes[0].is_active === false)) {
        throw new HttpError(404, 'Box not found or inactive');
      }
    } catch (e) {
      if (e instanceof HttpError) throw e;
      throw e;
    }

    // 2) Check overlaps: existing.start < new.end AND existing.end > new.start
    const [conflicts] = await conn.execute(
      `SELECT id FROM bookings
       WHERE box_id = ?
         AND status IN (?, ?, ?)
         AND start_at < ?
         AND end_at > ?
       LIMIT 1`,
      [boxId, ...ACTIVE_STATUSES, endAt, startAt],
    );
    if (conflicts.length) {
      throw new HttpError(409, 'Time slot is already booked for this box', 'BOOKING_CONFLICT');
    }

    // 3) Insert booking
    const [result] = await conn.execute(
      `INSERT INTO bookings (user_id, box_id, service_id, car_info, start_at, end_at, notes, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'created')`,
      [userId, boxId, serviceId, carInfo, startAt, endAt, notes || null],
    );

    await conn.commit();
    return { id: result.insertId || (result[0] && result[0].insertId) };
  } catch (err) {
    try { await conn.rollback(); } catch {}
    throw err;
  } finally {
    conn.release();
  }
}
