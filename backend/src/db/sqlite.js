import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = process.env.SQLITE_PATH || path.join(__dirname, '../../autoservice.db');
export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
export const usingSqlite = true;

export async function query(sql, params = []) {
  const stmt = db.prepare(sql.replace(/\?/g, () => params.shift()));
  // Fallback to simple param binding for named-style not used; but we use ? in most places.
  // Re-prepare properly
}

export function getConnection() {
  return {
    async beginTransaction(){ db.prepare('BEGIN IMMEDIATE').run(); },
    async commit(){ db.prepare('COMMIT').run(); },
    async rollback(){ db.prepare('ROLLBACK').run(); },
    async execute(sql, params = []){
      const p = Array.isArray(params) ? params : [];
      const stmt = db.prepare(sql.replace(/:\w+/g, (m)=>'?')); // rough
      // better: use our helper by converting
      return this._exec(sql, p);
    },
    _exec(sql, params){
      // replace named params? not used; just use positional by replacing ? in order if named passed oddly
      const isSelect = /^\s*SELECT/i.test(sql);
      try {
        if (isSelect) {
          const rows = db.prepare(sql).all(...params);
          return [rows, []];
        } else {
          const info = db.prepare(sql).run(...params);
          return [{ insertId: info.lastInsertRowid, affectedRows: info.changes }, []];
        }
      } catch(e) { throw e; }
    },
    release(){}
  };
}

export const pool = {
  async getConnection(){ return getConnection(); },
  async execute(sql, params){
    const c = getConnection();
    try { return c._exec(sql, params); } finally {}
  },
  async query(sql, params){ const [rows] = await this.execute(sql, params); return rows; }
};
