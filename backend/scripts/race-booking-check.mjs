// Race-condition check against the REAL API (no direct DB access, no copied
// booking logic): logs in, picks the first box/service, then fires 10
// parallel POST /api/bookings for the same box + start time via Promise.all.
// Expected: exactly one 201, the other nine 409 BOOKING_CONFLICT.
// Exit code 0 iff that happens, 1 otherwise.
// Usage: node scripts/race-booking-check.mjs [startAt]
//   startAt optional ("YYYY-MM-DD HH:MM:SS"); default: a random free slot
//   ~1 day..~70 days in the future so reruns do not collide with prior runs.
// Env: API_BASE (default http://127.0.0.1:4000/api),
//      SEED_EMAIL / SEED_PASSWORD (default seeded user user@autoservice.local / User123!)

const API_BASE = (process.env.API_BASE || 'http://127.0.0.1:4000/api').replace(/\/$/, '');
const EMAIL = process.env.SEED_EMAIL || 'user@autoservice.local';
const PASSWORD = process.env.SEED_PASSWORD || 'User123!';
const ATTEMPTS = 10;

function fmt(d) {
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

async function api(method, path, { token, body } = {}) {
  const r = await fetch(API_BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await r.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: r.status, json };
}

const login = await api('POST', '/auth/login', { body: { email: EMAIL, password: PASSWORD } });
if (login.status !== 200) {
  console.error(`Login failed (${login.status}):`, login.json);
  console.error('Run `npm run seed` first or set SEED_EMAIL/SEED_PASSWORD.');
  process.exit(1);
}
const token = login.json.accessToken;

const boxesRes = await api('GET', '/boxes?limit=1', { token });
const boxes = Array.isArray(boxesRes.json) ? boxesRes.json : boxesRes.json?.data;
if (!boxes?.length) { console.error('No boxes returned by API:', boxesRes.json); process.exit(1); }
const boxId = boxes[0].id;

const servicesRes = await api('GET', '/services', { token });
if (!Array.isArray(servicesRes.json) || !servicesRes.json.length) {
  console.error('No services returned by API:', servicesRes.json);
  process.exit(1);
}
const serviceId = servicesRes.json[0].id;

const startAt = process.argv[2]
  || fmt(new Date(Date.now() + (1440 + Math.floor(Math.random() * 100000)) * 60000));

console.log(`Race check via API: POST ${API_BASE}/bookings x${ATTEMPTS}, box=${boxId}, service=${serviceId}, startAt=${startAt}`);

const results = await Promise.all(
  Array.from({ length: ATTEMPTS }, (_, i) =>
    api('POST', '/bookings', {
      token,
      body: { boxId, serviceId, carInfo: `RACE-CHECK-${i + 1}`, startAt },
    }).then(({ status, json }) => ({ status, id: json?.id, endAt: json?.endAt, error: json?.error, code: json?.code }))),
);

console.table(results);
const success = results.filter((r) => r.status === 201).length;
const conflicts = results.filter((r) => r.status === 409).length;
console.log({ success, conflicts });

if (success === 1 && conflicts === ATTEMPTS - 1) {
  console.log(`PASS: exactly one booking created, ${ATTEMPTS - 1} rejected with 409.`);
} else {
  console.log(`FAIL: expected 1x201 and ${ATTEMPTS - 1}x409, got ${success}x201 and ${conflicts}x409.`);
  process.exitCode = 1;
}
