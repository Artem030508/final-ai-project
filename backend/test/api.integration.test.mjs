import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Isolated temp DB. Env must be set BEFORE importing app modules (pool/knex
// read SQLITE_PATH at load time), hence dynamic imports in before().
const tmpDb = path.join(os.tmpdir(), `autoservice-test-${process.pid}-${Date.now()}.db`);
process.env.SQLITE_PATH = tmpDb;
process.env.JWT_ACCESS_SECRET = 'test-access-secret-for-integration-tests';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-for-integration-tests';
delete process.env.NODE_ENV;

const PW = '123456';
let server, base, knex;
let admin, userA, userB; // {accessToken, refreshToken, user}
let box1, box2, svcOil, svcDiag;

async function req(method, p, { token, body } = {}) {
  const r = await fetch(base + p, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await r.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: r.status, json };
}

async function login(email, password = PW) {
  const r = await req('POST', '/auth/login', { body: { email, password } });
  assert.equal(r.status, 200, `login ${email}: ${JSON.stringify(r.json)}`);
  return r.json;
}

async function makeBooking(owner, { boxId = box1, serviceId = svcOil, startAt, carInfo = 'TEST-CAR' } = {}) {
  const r = await req('POST', '/bookings', { token: owner.accessToken, body: { boxId, serviceId, carInfo, startAt } });
  assert.equal(r.status, 201, `create booking: ${JSON.stringify(r.json)}`);
  assert.ok(r.json.id);
  return r.json;
}

before(async () => {
  const bcrypt = (await import('bcryptjs')).default;
  const { knexConnection } = await import('../src/db/knex.js');
  knex = knexConnection;
  await knex.migrate.latest();

  const hash = bcrypt.hashSync(PW, 10);
  const [adminId] = await knex('users').insert({ name: 'Admin', email: 'admin@test.local', password_hash: hash, role: 'admin' });
  assert.ok(adminId);
  const [b1] = await knex('boxes').insert({ name: 'Test Box 1', description: 't', image_url: null, is_active: 1 });
  const [b2] = await knex('boxes').insert({ name: 'Test Box 2', description: 't', image_url: null, is_active: 1 });
  const [s1] = await knex('services').insert({ name: 'Oil change', description: 't', duration_min: 60, price: 100, is_active: 1 });
  const [s2] = await knex('services').insert({ name: 'Diagnostics', description: 't', duration_min: 45, price: 100, is_active: 1 });
  box1 = b1; box2 = b2; svcOil = s1; svcDiag = s2;
  await knex.destroy();
  knex = null;

  const { app } = await import('../src/app.js');
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;

  admin = await login('admin@test.local');
  const ra = await req('POST', '/auth/register', { body: { name: 'User A', email: 'a@test.local', password: PW } });
  assert.equal(ra.status, 201);
  const rb = await req('POST', '/auth/register', { body: { name: 'User B', email: 'b@test.local', password: PW } });
  assert.equal(rb.status, 201);
  userA = { accessToken: ra.json.accessToken, refreshToken: ra.json.refreshToken, user: ra.json.user };
  userB = { accessToken: rb.json.accessToken, refreshToken: rb.json.refreshToken, user: rb.json.user };
});

after(async () => {
  if (knex) await knex.destroy();
  if (server) {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
  try {
    const { db } = await import('../src/db/pool.js');
    db.close();
  } catch {}
  for (const suffix of ['', '-wal', '-shm']) {
    try { fs.rmSync(tmpDb + suffix, { force: true }); } catch {}
  }
});

describe('auth & JWT', () => {
  it('register forces role=user even when body claims admin', async () => {
    const r = await req('POST', '/auth/register', { body: { name: 'Evil', email: 'evil@test.local', password: PW, role: 'admin' } });
    assert.equal(r.status, 201);
    assert.equal(r.json.user.role, 'user');
  });

  it('register rejects malformed email with 400', async () => {
    const r = await req('POST', '/auth/register', { body: { name: 'X', email: 'not-an-email', password: PW } });
    assert.equal(r.status, 400);
  });

  it('register rejects numeric email with 400 (not 500)', async () => {
    const r = await req('POST', '/auth/register', { body: { name: 'X', email: 12345, password: PW } });
    assert.equal(r.status, 400);
  });

  it('login with wrong password -> 401', async () => {
    const r = await req('POST', '/auth/login', { body: { email: 'a@test.local', password: 'wrong-pass' } });
    assert.equal(r.status, 401);
  });

  it('login SQL-injection attempt -> 401', async () => {
    const r = await req('POST', '/auth/login', { body: { email: "' OR 1=1 --", password: PW } });
    assert.equal(r.status, 401);
  });

  it('missing access token -> 401', async () => {
    const r = await req('GET', '/bookings');
    assert.equal(r.status, 401);
  });

  it('refresh rotates: new pair works, old refresh reuse -> 401', async () => {
    const s = await login('a@test.local');
    const r1 = await req('POST', '/auth/refresh', { body: { refreshToken: s.refreshToken } });
    assert.equal(r1.status, 200);
    assert.ok(r1.json.accessToken && r1.json.refreshToken);
    assert.notEqual(r1.json.refreshToken, s.refreshToken);
    const reuse = await req('POST', '/auth/refresh', { body: { refreshToken: s.refreshToken } });
    assert.equal(reuse.status, 401);
  });

  it('logout revokes refresh token: refresh after logout -> 401', async () => {
    const s = await login('a@test.local');
    const lo = await req('POST', '/auth/logout', { token: s.accessToken, body: { refreshToken: s.refreshToken } });
    assert.equal(lo.status, 204);
    const r = await req('POST', '/auth/refresh', { body: { refreshToken: s.refreshToken } });
    assert.equal(r.status, 401);
  });

  it('concurrent refresh with same token: exactly one 200, one 401', async () => {
    const s = await login('a@test.local');
    const [r1, r2] = await Promise.all([
      req('POST', '/auth/refresh', { body: { refreshToken: s.refreshToken } }),
      req('POST', '/auth/refresh', { body: { refreshToken: s.refreshToken } }),
    ]);
    assert.deepEqual([r1.status, r2.status].sort(), [200, 401]);
  });
});

describe('access rights & IDOR', () => {
  it('user B cannot read user A booking (404)', async () => {
    const bk = await makeBooking(userA, { startAt: '2028-01-10 09:00:00' });
    const r = await req('GET', `/bookings/${bk.id}`, { token: userB.accessToken });
    assert.equal(r.status, 404);
  });

  it('user B cannot cancel user A booking (404) and status is unchanged', async () => {
    const bk = await makeBooking(userA, { startAt: '2028-01-11 09:00:00' });
    const r = await req('PATCH', `/bookings/${bk.id}/status`, { token: userB.accessToken, body: { status: 'cancelled' } });
    assert.equal(r.status, 404);
    const after1 = await req('GET', `/bookings/${bk.id}`, { token: admin.accessToken });
    assert.equal(after1.json.status, 'created');
  });

  it('user B booking list does not contain user A booking', async () => {
    const bk = await makeBooking(userA, { startAt: '2028-01-12 09:00:00' });
    const list = await req('GET', '/bookings', { token: userB.accessToken });
    assert.equal(list.status, 200);
    assert.ok(!list.json.some((x) => x.id === bk.id));
  });

  it('ordinary user is forbidden from reports (403)', async () => {
    const r = await req('GET', '/reports/boxes-load', { token: userA.accessToken });
    assert.equal(r.status, 403);
  });

  it('ordinary user cannot create a service (403)', async () => {
    const r = await req('POST', '/services', { token: userA.accessToken, body: { name: 'Hack', description: 'x', durationMin: 10, price: 1 } });
    assert.equal(r.status, 403);
  });

  it('ordinary user cannot read status history journal (403)', async () => {
    const r = await req('GET', '/bookings/status-history', { token: userA.accessToken });
    assert.equal(r.status, 403);
  });

  it('booking with spoofed userId in body still belongs to caller (JWT)', async () => {
    const r = await req('POST', '/bookings', {
      token: userA.accessToken,
      body: { boxId: box1, serviceId: svcOil, carInfo: 'SPOOF', startAt: '2028-01-13 09:00:00', userId: admin.user.id },
    });
    assert.equal(r.status, 201);
    const got = await req('GET', `/bookings/${r.json.id}`, { token: admin.accessToken });
    assert.equal(got.json.user_id, userA.user.id);
  });
});

describe('status transitions', () => {
  it('invalid transition created->completed -> 409', async () => {
    const bk = await makeBooking(userA, { startAt: '2028-02-10 09:00:00' });
    const r = await req('PATCH', `/bookings/${bk.id}/status`, { token: admin.accessToken, body: { status: 'completed' } });
    assert.equal(r.status, 409);
    assert.equal(r.json.code, 'INVALID_TRANSITION');
  });

  it('user cannot confirm own booking (403)', async () => {
    const bk = await makeBooking(userA, { startAt: '2028-02-11 09:00:00' });
    const r = await req('PATCH', `/bookings/${bk.id}/status`, { token: userA.accessToken, body: { status: 'confirmed' } });
    assert.equal(r.status, 403);
  });

  it('admin confirm succeeds and is written to status history', async () => {
    const bk = await makeBooking(userA, { startAt: '2028-02-12 09:00:00' });
    const r = await req('PATCH', `/bookings/${bk.id}/status`, { token: admin.accessToken, body: { status: 'confirmed' } });
    assert.equal(r.status, 200);
    const h = await req('GET', `/bookings/status-history?bookingId=${bk.id}`, { token: admin.accessToken });
    assert.equal(h.status, 200);
    assert.equal(h.json.length, 1);
    assert.equal(h.json[0].old_status, 'created');
    assert.equal(h.json[0].new_status, 'confirmed');
    assert.equal(h.json[0].actor_email, 'admin@test.local');
  });

  it('owner can cancel; cancelled->confirmed afterwards -> 409', async () => {
    const bk = await makeBooking(userA, { startAt: '2028-02-13 09:00:00' });
    const c = await req('PATCH', `/bookings/${bk.id}/status`, { token: userA.accessToken, body: { status: 'cancelled' } });
    assert.equal(c.status, 200);
    const r = await req('PATCH', `/bookings/${bk.id}/status`, { token: admin.accessToken, body: { status: 'confirmed' } });
    assert.equal(r.status, 409);
  });

  it('invalid transition writes no history row', async () => {
    const bk = await makeBooking(userA, { startAt: '2028-02-14 09:00:00' });
    const r = await req('PATCH', `/bookings/${bk.id}/status`, { token: admin.accessToken, body: { status: 'in_progress' } });
    assert.equal(r.status, 409);
    const h = await req('GET', `/bookings/status-history?bookingId=${bk.id}`, { token: admin.accessToken });
    assert.equal(h.json.length, 0);
  });
});

describe('duration from service', () => {
  it('end is computed server-side from service duration (45 min) without client endAt', async () => {
    const bk = await makeBooking(userA, { serviceId: svcDiag, startAt: '2028-03-10 09:00:00' });
    assert.equal(bk.endAt, '2028-03-10 09:45:00');
    const got = await req('GET', `/bookings/${bk.id}`, { token: userA.accessToken });
    assert.equal(got.json.end_at, '2028-03-10 09:45:00');
  });

  it('bogus client-supplied endAt is ignored', async () => {
    const r = await req('POST', '/bookings', {
      token: userA.accessToken,
      body: { boxId: box2, serviceId: svcOil, carInfo: 'BOGUS-END', startAt: '2028-03-11 09:00:00', endAt: '2035-01-01 09:00:00' },
    });
    assert.equal(r.status, 201);
    assert.equal(r.json.endAt, '2028-03-11 10:00:00');
  });

  it('booking with nonexistent service -> 404 (not 500)', async () => {
    const r = await req('POST', '/bookings', {
      token: userA.accessToken,
      body: { boxId: box1, serviceId: 999999, carInfo: 'NOSVC', startAt: '2028-03-12 09:00:00' },
    });
    assert.equal(r.status, 404);
  });
});

describe('concurrent booking', () => {
  it('5 parallel requests for same slot: exactly one 201, rest 409, one booking stored', async () => {
    const body = { boxId: box2, serviceId: svcOil, carInfo: 'RACE', startAt: '2029-05-05 09:00:00' };
    const results = await Promise.all(
      Array.from({ length: 5 }, () => req('POST', '/bookings', { token: userA.accessToken, body })),
    );
    const created = results.filter((r) => r.status === 201);
    const conflicts = results.filter((r) => r.status === 409);
    assert.equal(created.length, 1, `statuses: ${results.map((r) => r.status).join(',')}`);
    assert.equal(conflicts.length, 4);

    const list = await req('GET', `/bookings?boxId=${box2}`, { token: admin.accessToken });
    const atSlot = list.json.filter((x) => String(x.start_at).startsWith('2029-05-05 09:00'));
    assert.equal(atSlot.length, 1);
  });
});
