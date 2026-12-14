// Migration 2: booking status-change audit journal (6th table).
const STATUSES = ['created', 'confirmed', 'in_progress', 'completed', 'cancelled'];

export async function up(knex) {
  if (await knex.schema.hasTable('booking_status_history')) return;
  await knex.schema.createTable('booking_status_history', (t) => {
    t.bigIncrements('id').primary();
    t.bigInteger('booking_id').unsigned().notNullable().references('id').inTable('bookings').onDelete('CASCADE');
    t.bigInteger('actor_user_id').unsigned().notNullable().references('id').inTable('users');
    t.enum('old_status', STATUSES).notNullable();
    t.enum('new_status', STATUSES).notNullable();
    t.timestamp('created_at').defaultTo(knex.fn.now());
    t.index(['booking_id', 'id'], 'idx_status_history_booking');
    t.index('created_at', 'idx_history_created');
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists('booking_status_history');
}
