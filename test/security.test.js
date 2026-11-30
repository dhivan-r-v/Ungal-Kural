'use strict';
// Privacy and security: officer sign-in, ticket keys, verified status checks, rate limits,
// masked phone numbers, the SMS outbox, and routing to the ticket's own local body.
process.env.DB_PATH = ':memory:';
process.env.MAX_TICKETS_PER_PHONE_PER_DAY = '1000';
delete process.env.OFFICER_PIN;
delete process.env.SMS_WEBHOOK_URL;
const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../server/index');
const { DEMO_PIN } = require('../server/security');

let base;
let server;
test.before(() => new Promise((resolve) => { server = app.listen(0, () => { base = `http://127.0.0.1:${server.address().port}`; resolve(); }); }));
test.after(() => new Promise((resolve) => server.close(resolve)));

async function call(method, path, body, headers = {}) {
  const res = await fetch(base + path, {
    method, headers: { 'Content-Type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json().catch(() => ({})), cookie: res.headers.get('set-cookie') };
}

let officer = null;
async function signIn() {
  if (officer) return officer;
  const r = await call('POST', '/api/officer/login', { pin: DEMO_PIN });
  assert.equal(r.status, 200);
  officer = { Cookie: r.cookie.split(';')[0] };
  return officer;
}

// Filing many test tickets from one address would hit the 10-an-hour limit, so it is off while filing.
async function file(draft) {
  process.env.RATE_LIMITS = 'off';
  const r = await call('POST', '/api/confirm', { alternatives: ['ஆமா'], draft: { landmark: 'கோவில் பக்கத்துல', phone: '9876543210', ...draft } });
  delete process.env.RATE_LIMITS;
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body.ticket;
}

test('The ticket list, status changes and demo controls need an officer sign-in', async () => {
  assert.equal((await call('GET', '/api/tickets')).status, 401);
  assert.equal((await call('PATCH', '/api/tickets/UKL-1201', { status: 'resolved' })).status, 401);
  assert.equal((await call('PATCH', '/api/tickets/UKL-1201/sent', { via: 'email' })).status, 401);
  assert.equal((await call('POST', '/api/demo/reset')).status, 401);
  assert.equal((await call('POST', '/api/officer/login', { pin: '0000' })).status, 401);
  const list = await call('GET', '/api/tickets', undefined, await signIn());
  assert.equal(list.status, 200);
  assert.ok(list.body.tickets.length >= 6);
});

test('Officer lists show phone numbers masked', async () => {
  const list = await call('GET', '/api/tickets', undefined, await signIn());
  const t = list.body.tickets.find((x) => x.id === 'UKL-1201');
  assert.equal(t.phone, '90•••••001');
  assert.ok(list.body.tickets.every((x) => !/^\d{10}$/.test(x.phone)));
});

test('A ticket can be read only with its key (or by an officer); guessing the number is not enough', async () => {
  const t = await file({ category: 'water', ward: '12' });
  assert.match(t.accessKey, /^[0-9a-f]{32}$/);
  assert.equal((await call('GET', `/api/tickets/${t.id}`)).status, 404);
  assert.equal((await call('GET', `/api/tickets/${t.id}`, undefined, { 'X-Ticket-Key': '0'.repeat(32) })).status, 404);
  const mine = await call('GET', `/api/tickets/${t.id}`, undefined, { 'X-Ticket-Key': t.accessKey });
  assert.equal(mine.status, 200);
  assert.equal(mine.body.ticket.phone, '9876543210', 'the citizen sees their own full number on the petition');
  assert.equal((await call('GET', `/api/tickets/${t.id}`, undefined, await signIn())).status, 200);
  // "Is it fixed?" and "heard" need the key too.
  assert.equal((await call('POST', `/api/tickets/${t.id}/verdict`, { fixed: true })).status, 404);
  assert.equal((await call('POST', `/api/tickets/${t.id}/seen`)).status, 404);
  const latest = await call('POST', '/api/tickets/mine', { keys: [{ id: t.id, key: t.accessKey }] });
  assert.equal(latest.body.ticket.id, t.id);
});

test('Status by voice needs the phone number and the ticket number', async () => {
  const t = await file({ category: 'garbage', ward: '8', phone: '9123456780' });
  const step1 = await call('POST', '/api/status-by-voice', { alternatives: ['ஒன்பது ஒன்று இரண்டு மூன்று நான்கு ஐந்து ஆறு ஏழு எட்டு பூஜ்ஜியம்'] });
  assert.deepEqual(step1.body, { phone: '9123456780', needNumber: true });
  assert.equal(step1.body.ticket, undefined, 'a phone number alone reveals nothing');
  const unknown = await call('POST', '/api/status-by-voice', { alternatives: ['9999999999'] });
  assert.deepEqual(unknown.body, { phone: '9999999999', needNumber: true }, 'same answer for a phone with no tickets');
  const wrong = await call('POST', '/api/status-by-voice', { alternatives: ['1 2 3 4'], phone: '9123456780' });
  assert.equal(wrong.body.ticket, null);
  assert.equal(wrong.body.notFound, true);
  const digits = t.id.slice(4);
  const right = await call('POST', '/api/status-by-voice', { alternatives: [digits.split('').join(' ')], phone: '9123456780' });
  assert.equal(right.body.ticket.id, t.id);
  assert.match(right.body.ticket.accessKey, /^[0-9a-f]{32}$/, 'this device now holds the key');
  assert.equal((await call('GET', `/api/tickets/${t.id}`, undefined, { 'X-Ticket-Key': t.accessKey })).status, 200, 'the first device keeps its key');
  assert.equal((await call('GET', `/api/tickets/${t.id}`, undefined, { 'X-Ticket-Key': right.body.ticket.accessKey })).status, 200);
});

test('A status question only finds tickets this device holds keys for', async () => {
  const r = await call('POST', '/api/parse', { alternatives: ['என் புகார் நிலை என்ன'], draft: {}, savedPhone: '9876543210' });
  assert.equal(r.body.intent, 'CHECK_STATUS');
  assert.equal(r.body.ticket, null, 'a saved phone number is not enough');
});

test('Repeated sign-in attempts are rate limited', async () => {
  let last;
  for (let i = 0; i < 10; i++) last = await call('POST', '/api/officer/login', { pin: `x${i}` });
  assert.equal(last.status, 429);
});

test('Every ticket change is queued as an SMS; without a provider it is marked not sent', async () => {
  const t = await file({ category: 'roads', ward: '3', phone: '9000011111' });
  await call('PATCH', `/api/tickets/${t.id}/sent`, { via: 'email', ref: 'GCC-42' }, await signIn());
  await call('PATCH', `/api/tickets/${t.id}`, { status: 'resolved' }, await signIn());
  const list = await call('GET', '/api/tickets', undefined, await signIn());
  const msgs = list.body.outbox.filter((m) => m.ticketId === t.id);
  assert.deepEqual(msgs.map((m) => m.event).sort(), ['filed', 'resolved', 'sent']);
  assert.ok(msgs.every((m) => m.status === 'not_sent' && m.to === '90•••••111'));
  assert.equal(list.body.sms, false);
});

test('Complaints go to the ticket\'s own local body, with its official email', async () => {
  const town = await file({ category: 'water', panchayat: 'அருமனை' });
  assert.equal(town.placeKind, 'town_panchayat');
  assert.equal(town.office.email, 'arumanaipanchayat@gmail.com');
  assert.match(town.office.officerTitle, /Executive Officer/);

  const muni = await file({ category: 'garbage', panchayat: 'ஆற்காடு', district: 'Ranipet' }); // a name in two districts: the app asks which
  assert.equal(muni.placeKind, 'municipality');
  assert.equal(muni.office.email, 'commr.arcot@tn.gov.in');
  assert.equal(muni.office.escalateTo.email, 'rdma.vellore@tn.gov.in', 'escalation goes to the Regional Director');

  const village = await file({ category: 'roads', panchayat: 'பேச்சிப்பாறை' });
  assert.equal(village.placeKind, 'village_panchayat');
  assert.match(village.office.officerTitle, /Block Development Officer/);
  assert.equal(village.office.email, null);
  assert.equal(village.office.fallback.email, 'cmcell@tn.gov.in');

  const chennai = await file({ category: 'water', ward: '12' });
  assert.match(chennai.office.name, /Metro Water/, 'a ward number with no known place keeps the city department');
});

test('Overdue tickets are escalated in real time and the citizen is told', async () => {
  const tickets = require('../server/tickets');
  const clock = require('../server/clock');
  const t = await file({ category: 'streetlight', ward: '5', phone: '9000022222' });
  clock.skipDays(10);
  try {
    assert.ok(tickets.escalateOverdue() >= 1);
  } finally { clock.reset(); }
  const list = await call('GET', '/api/tickets', undefined, await signIn());
  assert.ok(list.body.outbox.some((m) => m.ticketId === t.id && m.event === 'escalated'));
});

// User test (30 Nov, the tester's mother): asked for yesterday's complaint, did not remember the ticket number.
test('"I don\'t remember the number": the phone number and the place of the complaint find it', async () => {
  const t = await file({ category: 'water', panchayat: 'அருமனை', phone: '9345678120' });
  const step2 = await call('POST', '/api/status-by-voice', { alternatives: ['மறந்துட்டேன்'], phone: '9345678120' });
  assert.equal(step2.body.forgot, true);
  assert.equal(step2.body.ticket, null);
  const wrongPlace = await call('POST', '/api/status-by-voice', { alternatives: ['பேச்சிப்பாறை'], phone: '9345678120', byPlace: true });
  assert.equal(wrongPlace.body.ticket, null);
  const otherPhone = await call('POST', '/api/status-by-voice', { alternatives: ['அருமனை'], phone: '9000000001', byPlace: true });
  assert.equal(otherPhone.body.ticket, null, 'the place alone is not enough');
  const right = await call('POST', '/api/status-by-voice', { alternatives: ['அரண்மனை பஞ்சாயத்து'], phone: '9345678120', byPlace: true });
  assert.equal(right.body.ticket.id, t.id, 'matched by sound, like the place question');
  assert.match(right.body.ticket.accessKey, /^[0-9a-f]{32}$/);
});

test('A status question in the middle of another conversation is answered as a status question', async () => {
  const r = await call('POST', '/api/parse', {
    alternatives: ['நேத்து ஃபைல் பண்ண கம்ப்ளைன்ட் ஓட ஸ்டேட்டஸ் சொல்லு.'],
    draft: { recordType: 'certificate' }, expecting: 'certificateType',
  });
  assert.equal(r.body.intent, 'CHECK_STATUS');
});

test('"My complaints" lists every ticket this device holds keys for', async () => {
  const a = await file({ category: 'water', ward: '7', phone: '9111122222' });
  const b = await file({ category: 'garbage', ward: '7', phone: '9111122222' });
  const r = await call('POST', '/api/tickets/mine', { keys: [{ id: a.id, key: a.accessKey }, { id: b.id, key: b.accessKey }, { id: 'UKL-1201', key: '0'.repeat(32) }] });
  assert.deepEqual(r.body.tickets.map((t) => t.id).sort(), [a.id, b.id].sort());
});
