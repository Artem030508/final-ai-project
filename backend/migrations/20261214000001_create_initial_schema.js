// Migration 1: initial AutoService schema (5 tables).
// Equivalent of the former sql/schema.sql / sql/schema_sqlite.sql.
// hasTable guards make it safe on databases created by the old schema scripts.
const STATUSES = ['created', 'confirmed', 'in_progress', 'completed', 'cancelled'];

export async function up(knex) {
  if (!(await knex.schema.hasTable('users'))) {
    await knex.schema.createTable('users', (t) => {
      t.bigIncrements('id').primary();
      t.string('name', 120).notNullable();
      t.string('email', 190).notNullable().unique();
      t.string('password_hash', 255).notNullable();
      t.enum('role', ['admin', 'moderator', 'user']).notNullable().defaultTo('user');
      t.timestamp('created_at').defaultTo(knex.fn.now());
      t.timestamp('updated_at').defaultTo(knex.fn.now());
    });
  }

  if (!(await knex.schema.hasTable('refresh_tokens'))) {
    await knex.schema.createTable('refresh_tokens', (t) => {
      t.bigIncrements('id').primary();
      t.bigInteger('user_id').unsigned().notNullable().references('id').inTable('users').onDelete('CASCADE');
      t.string('token_hash', 64).notNullable().unique();
      t.dateTime('expires_at').notNullable();
      t.dateTime('revoked_at').nullable();
      t.string('replaced_by', 64).nullable();
      t.timestamp('created_at').defaultTo(knex.fn.now());
      t.index('user_id', 'idx_refresh_user');
      t.index('expires_at', 'idx_refresh_expires');
    });
  }

  if (!(await knex.schema.hasTable('services'))) {
    await knex.schema.createTable('services', (t) => {
      t.bigIncrements('id').primary();
      t.string('name', 150).notNullable();
      t.text('description').nullable();
      t.integer('duration_min').unsigned().notNullable();
      t.decimal('price', 10, 2).notNullable().defaultTo(0);
      t.boolean('is_active').notNullable().defaultTo(true);
      t.timestamp('created_at').defaultTo(knex.fn.now());
      t.timestamp('updated_at').defaultTo(knex.fn.now());
    });
  }

  if (!(await knex.schema.hasTable('boxes'))) {
    await knex.schema.createTable('boxes', (t) => {
      t.bigIncrements('id').primary();
      t.string('name', 100).notNullable().unique();
      t.text('description').nullable();
      t.string('image_url', 500).nullable();
      t.boolean('is_active').notNullable().defaultTo(true);
      t.timestamp('created_at').defaultTo(knex.fn.now());
      t.timestamp('updated_at').defaultTo(knex.fn.now());
      t.index('name', 'idx_boxes_name');
      t.index('is_active', 'idx_boxes_is_active');
    });
  }

  if (!(await knex.schema.hasTable('bookings'))) {
    await knex.schema.createTable('bookings', (t) => {
      t.bigIncrements('id').primary();
      t.bigInteger('user_id').unsigned().notNullable().references('id').inTable('users');
      t.bigInteger('box_id').unsigned().notNullable().references('id').inTable('boxes');
      t.bigInteger('service_id').unsigned().notNullable().references('id').inTable('services');
      t.string('car_info', 255).notNullable();
      t.dateTime('start_at').notNullable();
      t.dateTime('end_at').notNullable();
      t.enum('status', STATUSES).notNullable().defaultTo('created');
      t.text('notes').nullable();
      t.timestamp('created_at').defaultTo(knex.fn.now());
      t.timestamp('updated_at').defaultTo(knex.fn.now());
      t.index('user_id', 'idx_booking_user');
      t.index(['box_id', 'start_at'], 'idx_booking_box_start');
      t.index(['box_id', 'status'], 'idx_booking_box_status');
      t.index(['status', 'start_at'], 'idx_booking_status_start');
    });
  }
}

export async function down(knex) {
  await knex.schema.dropTableIfExists('bookings');
  await knex.schema.dropTableIfExists('refresh_tokens');
  await knex.schema.dropTableIfExists('boxes');
  await knex.schema.dropTableIfExists('services');
  await knex.schema.dropTableIfExists('users');
}
