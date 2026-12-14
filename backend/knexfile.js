import 'dotenv/config';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const useMysql = process.env.DB_CLIENT === 'mysql2';

const config = {
  client: useMysql ? 'mysql2' : 'better-sqlite3',
  connection: useMysql
    ? {
        host: process.env.DB_HOST || 'localhost',
        port: Number(process.env.DB_PORT || 3306),
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'autoservice',
      }
    : {
        filename: process.env.SQLITE_PATH || path.join(__dirname, 'autoservice.db'),
      },
  ...(useMysql
    ? {}
    : {
        useNullAsDefault: true,
        pool: {
          afterCreate: (conn, done) => {
            try { conn.pragma('foreign_keys = ON'); } catch {}
            done();
          },
        },
      }),
  migrations: {
    directory: path.join(__dirname, 'migrations'),
    tableName: 'knex_migrations',
  },
};

export default { development: config };
