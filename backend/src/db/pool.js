import 'dotenv/config';
import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = process.env.SQLITE_PATH || path.join(__dirname, '../../autoservice.db');
export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Schema is managed by knex migrations (backend/migrations), applied at
// server startup in src/server.js — pool.js no longer executes schema SQL.

// All code shares ONE better-sqlite3 connection, so transactions must be
// serialized: a second BEGIN IMMEDIATE while one is open would error (and a
// stray ROLLBACK would roll back the other request's transaction). This
// mutex makes concurrent booking requests queue up, so overlap checks see
// already-committed bookings and correctly return 409 instead of 500.
let txTail = Promise.resolve();
function acquireTxLock() {
  let release;
  const acquired = new Promise((r) => { release = r; });
  const waitFor = txTail;
  txTail = waitFor.then(() => acquired);
  return { waitFor, release };
}


export const pool = {
  async getConnection() {
    return {
      inTx: false,
      _releaseTx: null,
      async beginTransaction() {
        if (this.inTx) return;
        const { waitFor, release } = acquireTxLock();
        this._releaseTx = release;
        await waitFor;
        try {
          db.exec('BEGIN IMMEDIATE');
          this.inTx = true;
        } catch (e) {
          const r = this._releaseTx; this._releaseTx = null; r?.();
          throw e;
        }
      },
      async commit() {
        if (!this.inTx) return;
        try { db.exec('COMMIT'); }
        catch (e) { try { db.exec('ROLLBACK'); } catch {} throw e; }
        finally {
          this.inTx = false;
          const r = this._releaseTx; this._releaseTx = null; r?.();
        }
      },
      async rollback() {
        if (!this.inTx) return;
        try { db.exec('ROLLBACK'); } catch {}
        this.inTx = false;
        const r = this._releaseTx; this._releaseTx = null; r?.();
      },
      async execute(sql, params = []) {
        const p = Array.isArray(params) ? params.map(v => (v instanceof Date ? v.toISOString().replace('T',' ').slice(0,19) : v)) : [];
        const isSelect = /^\s*(SELECT|WITH)/i.test(sql);
        try {
          if (isSelect) {
            const stmt = db.prepare(sql);
            const rows = p.length ? stmt.all(...p) : stmt.all();
            return [rows, []];
          } else {
            const stmt = db.prepare(sql);
            const info = p.length ? stmt.run(...p) : stmt.run();
            return [{ insertId: info.lastInsertRowid, affectedRows: info.changes }, info];
          }
        } catch (e) { throw e; }
      },
      release() {
        if (this.inTx) {
          try { db.exec('ROLLBACK'); } catch {}
          this.inTx = false;
        }
        const r = this._releaseTx; this._releaseTx = null; r?.();
      }
    };
  },
  async execute(sql, params = []) {
    const c = await this.getConnection();
    try { return await c.execute(sql, params); } finally { c.release(); }
  }
};
