import 'dotenv/config';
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

// Ensure schema
const schemaPath = path.join(__dirname, '../../sql/schema_sqlite.sql');
if (fs.existsSync(schemaPath)) {
  try { db.exec(fs.readFileSync(schemaPath, 'utf8')); } catch {}
}

// Migration: boxes.image_url for existing SQLite databases + backfill placeholders.
try {
  const cols = db.prepare("PRAGMA table_info(boxes)").all();
  if (!cols.some((c) => c.name === 'image_url')) {
    db.exec('ALTER TABLE boxes ADD COLUMN image_url TEXT');
  }
  db.exec("UPDATE boxes SET image_url = 'https://picsum.photos/seed/box-' || id || '/800/500' WHERE image_url IS NULL OR image_url = ''");
} catch {}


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
