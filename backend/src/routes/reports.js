import { Router } from 'express';
import { pool } from '../db/pool.js';
import { asyncHandler } from '../middleware/errors.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { parseReportDates } from '../services/validators.js';

export const reportRouter = Router();

reportRouter.use(authenticate, authorize('admin', 'moderator'));

// SQL aggregation report (safe parameterized query). Date filters are in ON.
reportRouter.get('/boxes-load', asyncHandler(async (req, res) => {
  const { dateFrom, dateTo } = parseReportDates(req.query);
  const [rows] = await pool.execute(
    `SELECT b.id, b.name,
            COUNT(bk.id) AS total_bookings,
            COALESCE(SUM(bk.status = 'cancelled'), 0) AS cancelled_bookings,
            COALESCE(SUM(bk.status = 'completed'), 0) AS completed_bookings
     FROM boxes b
     LEFT JOIN bookings bk
       ON bk.box_id = b.id
      AND bk.start_at >= ?
      AND bk.start_at <  ?
     GROUP BY b.id, b.name
     ORDER BY b.name`,
    [dateFrom, dateTo],
  );
  res.json(rows);
}));

reportRouter.get('/boxes-load/export.csv', asyncHandler(async (req, res) => {
  const { dateFrom, dateTo } = parseReportDates(req.query);
  const [rows] = await pool.execute(
    `SELECT b.id, b.name,
            COUNT(bk.id) AS total_bookings,
            COALESCE(SUM(bk.status = 'cancelled'), 0) AS cancelled_bookings
     FROM boxes b
     LEFT JOIN bookings bk ON bk.box_id = b.id AND bk.start_at >= ? AND bk.start_at < ?
     GROUP BY b.id, b.name ORDER BY b.name`,
    [dateFrom, dateTo],
  );
  const header = 'id,name,total_bookings,cancelled_bookings\n';
  const body = rows.map(r => [r.id, JSON.stringify(r.name), r.total_bookings, r.cancelled_bookings].join(',')).join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="boxes-load.csv"');
  res.send(header + body + '\n');
}));
