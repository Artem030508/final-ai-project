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


export const pool = {
  async getConnection() {
    return {
      inTx: false,
      async beginTransaction() { 
        if (this.inTx) { this.inTx = true; return; }
        db.exec('BEGIN IMMEDIATE'); 
        this.inTx = true; 
      },
      async commit() { 
        if (!this.inTx) return; 
        try { db.exec('COMMIT'); } catch (e) { this.inTx = false; throw e; }
        this.inTx = false; 
      },
      async rollback() { 
        if (!this.inTx) return; 
        try { db.exec('ROLLBACK'); } catch {} 
        this.inTx = false; 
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
      release() { this.inTx = false; }
    };
  },
  async execute(sql, params = []) {
    const c = await this.getConnection();
    try { return await c.execute(sql, params); } finally { c.release(); }
  }
};
