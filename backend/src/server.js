import { app } from './app.js';
import { config } from './config/index.js';
import { knexConnection } from './db/knex.js';

try {
  const [, applied] = await knexConnection.migrate.latest();
  if (applied.length) console.log('Migrations applied:', applied.join(', '));
  await knexConnection.destroy();
} catch (err) {
  console.error('Migration failed:', err);
  process.exit(1);
}

app.listen(config.port, () => {
  console.log(`AutoService API listening on http://localhost:${config.port}`);
});
