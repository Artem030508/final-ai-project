import bcrypt from 'bcryptjs';
import { knexConnection as knex } from '../src/db/knex.js';

// Demo seed: one working account per role, 24 boxes, 36 bookings.
// Idempotent: safe to run repeatedly (upserts by natural keys; seeded
// bookings are deleted and re-inserted). Credentials are documented in README.

const USERS = [
  { name: 'Admin', email: 'admin@autoservice.local', password: 'Admin123!', role: 'admin' },
  { name: 'Moderator', email: 'moderator@autoservice.local', password: 'Moderator123!', role: 'moderator' },
  { name: 'Client', email: 'user@autoservice.local', password: 'User123!', role: 'user' },
];

const SERVICES = [
  { name: 'Oil change', description: 'Engine oil and filter replacement', duration_min: 60, price: 2500 },
  { name: 'Diagnostics', description: 'Computer diagnostics', duration_min: 45, price: 1800 },
  { name: 'Brake service', description: 'Brake pads inspection/replacement', duration_min: 90, price: 4200 },
  { name: 'Tire fitting', description: 'Wheel mounting and balancing', duration_min: 30, price: 1000 },
];

const BOX_KINDS = ['General service bay', 'Diagnostics bay', 'Brake/suspension bay', 'Alignment bay'];
const BOXES = Array.from({ length: 24 }, (_, i) => ({
  name: `Box ${i + 1}`,
  description: BOX_KINDS[i % BOX_KINDS.length],
  image_url: `https://picsum.photos/seed/box-${i + 1}/800/500`,
  is_active: 1,
}));

const BOOKING_STATUSES = ['completed', 'completed', 'confirmed', 'in_progress', 'created', 'cancelled'];
const BOOKING_COUNT = 36;

function fmt(d) {
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

try {
  await knex.migrate.latest();

  const inserted = await knex.transaction(async (trx) => {
    const userIds = {};
    for (const u of USERS) {
      const passwordHash = bcrypt.hashSync(u.password, 10);
      await trx('users')
        .insert({ name: u.name, email: u.email, password_hash: passwordHash, role: u.role })
        .onConflict('email')
        .merge({ name: u.name, password_hash: passwordHash, role: u.role });
      const [row] = await trx('users').where({ email: u.email }).select('id');
      userIds[u.role] = row.id;
    }

    const serviceIds = [];
    for (const s of SERVICES) {
      // services.name has no unique index, so upsert manually by name.
      const [existing] = await trx('services').where({ name: s.name }).select('id');
      if (existing) {
        await trx('services').where({ id: existing.id }).update({ description: s.description, duration_min: s.duration_min, price: s.price, is_active: 1 });
        serviceIds.push(existing.id);
      } else {
        const [id] = await trx('services').insert({ ...s, is_active: 1 });
        serviceIds.push(id);
      }
    }

    const boxIds = [];
    for (const b of BOXES) {
      await trx('boxes')
        .insert(b)
        .onConflict('name')
        .merge({ description: b.description, image_url: b.image_url, is_active: 1 });
      const [row] = await trx('boxes').where({ name: b.name }).select('id');
      boxIds.push(row.id);
    }

    await trx('bookings').where('car_info', 'like', 'SEED-%').del();
    const rows = [];
    for (let i = 0; i < BOOKING_COUNT; i++) {
      const service = SERVICES[i % SERVICES.length];
      const dayOffset = Math.floor(i / BOXES.length);
      const start = new Date(2026, 11, 20 + dayOffset, 9 + (i % 3) * 3, 0, 0);
      const end = new Date(start.getTime() + service.duration_min * 60000);
      rows.push({
        user_id: i % 10 === 9 ? userIds.moderator : userIds.user,
        box_id: boxIds[i % boxIds.length],
        service_id: serviceIds[i % serviceIds.length],
        car_info: `SEED-${String(i + 1).padStart(3, '0')}`,
        start_at: fmt(start),
        end_at: fmt(end),
        status: BOOKING_STATUSES[i % BOOKING_STATUSES.length],
        notes: 'Seeded demo booking',
      });
    }
    await trx('bookings').insert(rows);
    return rows.length;
  });

  const [{ c: boxCount }] = await knex('boxes').count({ c: '*' });
  const [{ c: bookingCount }] = await knex('bookings').count({ c: '*' });
  console.log(`Seed complete: ${inserted} demo bookings written. Totals: boxes=${boxCount}, bookings=${bookingCount}`);
  console.log('Accounts (see README):');
  for (const u of USERS) console.log(`  ${u.role}: ${u.email} / ${u.password}`);
} finally {
  await knex.destroy();
}
