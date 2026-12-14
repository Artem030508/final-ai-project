import { knexConnection } from '../src/db/knex.js';

const [, applied] = await knexConnection.migrate.latest();
console.log('SQLite migrations applied:', applied.length ? applied.join(', ') : '(none, already up to date)');
await knexConnection.destroy();
