import { pool } from '../src/db/pool.js';

const [boxId, serviceId, userId] = process.argv.slice(2).map(Number);
if (!boxId || !serviceId || !userId) {
  console.error('Usage: node scripts/race-booking-check.mjs <boxId> <serviceId> <userId>');
  process.exit(1);
}
const startAt = process.argv[5] || '2026-12-03 10:00:00';
const endAt = process.argv[6] || '2026-12-03 11:00:00';

async function tryBook(i) {
  const conn = await pool.getConnection();
  try {
    try { conn.db = (await import('../src/db/pool.js')).db; } catch {}
    try { (await import('../src/db/pool.js')).db.exec('BEGIN IMMEDIATE'); } catch(e) { /* */ }
    const [boxes] = await conn.execute('SELECT id, is_active FROM boxes WHERE id = ?', [boxId]);
    if (!boxes.length || boxes[0].is_active == 0) { try { (await import('../src/db/pool.js')).db.exec('ROLLBACK'); } catch{} return { ok: false, status: 404 }; }
    const [conflicts] = await conn.execute(
      `SELECT id FROM bookings WHERE box_id = ? AND status IN ('created','confirmed','in_progress') AND start_at < ? AND end_at > ? LIMIT 1`,
      [boxId, endAt, startAt],
    );
    if (conflicts.length) { try { (await import('../src/db/pool.js')).db.exec('ROLLBACK'); } catch{} return { ok: false, status: 409, code: 'BOOKING_CONFLICT' }; }
    const [result] = await conn.execute(
      `INSERT INTO bookings (user_id, box_id, service_id, car_info, start_at, end_at, status) VALUES (?, ?, ?, ?, ?, ?, 'created')`,
      [userId, boxId, serviceId, `Race test ${i + 1}`, startAt, endAt],
    );
    try { (await import('../src/db/pool.js')).db.exec('COMMIT'); } catch(e) { try { (await import('../src/db/pool.js')).db.exec('ROLLBACK'); } catch{} throw e; }
    return { ok: true, id: result.insertId };
  } catch (e) {
    try { (await import('../src/db/pool.js')).db.exec('ROLLBACK'); } catch {}
    return { ok: false, status: e.status, code: e.code, error: e.message };
  } finally {
    conn.release();
  }
}


const attempts = Array.from({ length: 10 }, (_, i) => tryBook(i));
const results = await Promise.all(attempts);
console.table(results);
console.log({ success: results.filter(r => r.ok).length, conflicts: results.filter(r => r.status === 409).length });
try { if (pool.end) await pool.end(); } catch {}
