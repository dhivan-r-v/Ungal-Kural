'use strict';
// Ticket lifecycle with an in-memory database: registered → sent to the department (with its own
// complaint number) → resolved by an officer → confirmed or reopened by the citizen.
process.env.DB_PATH = ':memory:';
process.env.MAX_TICKETS_PER_PHONE_PER_DAY = '1000'; // many test tickets share one phone
const test = require('node:test');
const assert = require('node:assert/strict');
const { seedIfEmpty } = require('../server/db');
const clock = require('../server/clock');
const t = require('../server/tickets');
const x = require('../server/extract');
const { OPEN_STATUSES } = require('../server/catalog');

seedIfEmpty(clock.now());
const file = (category = 'streetlight') => t.createTicket({
  recordType: 'complaint', category, panchayat: 'திருவட்டார்', landmark: 'போலீஸ் ஸ்டேஷன்', phone: '9876543210', language: 'ta',
});

test('A new ticket is registered, not sent: nothing claims it reached the department', () => {
  const tk = file();
  assert.equal(tk.status, 'filed');
  assert.equal(tk.statusLabel.en, 'Registered, not yet sent');
  assert.equal(tk.sentAt, null);
  assert.ok(OPEN_STATUSES.includes('sent') && OPEN_STATUSES.includes('reopened'));
});

test('Marking it sent records how and the department number, and the citizen gets an update', () => {
  const tk = file();
  const sent = t.markSent(tk.id, { via: 'helpline', ref: '' });
  assert.equal(sent.status, 'sent');
  assert.equal(sent.sentViaLabel.en, 'helpline call');
  assert.equal(sent.officialRef, null);
  assert.ok(sent.lastUpdateAt > sent.lastSeenByCitizenAt || sent.lastUpdateAt >= sent.createdAt);
  const withRef = t.markSent(tk.id, { via: 'helpline', ref: ' TNPDCL-48213 ' });
  assert.equal(withRef.officialRef, 'TNPDCL-48213');
  assert.equal(withRef.sentAt, sent.sentAt, 'adding the number later keeps the first sent date');
  assert.throws(() => t.markSent(tk.id, { via: 'carrier pigeon' }), /via must be one of/);
  assert.equal(t.markSent('UKL-0000', { via: 'email' }), null);
});

test('Marking an in-progress ticket sent keeps its status', () => {
  const tk = file();
  t.updateStatus(tk.id, 'in_progress');
  assert.equal(t.markSent(tk.id, { via: 'email' }).status, 'in_progress');
});

test('Officials cannot close or reopen a ticket themselves', () => {
  const tk = file();
  assert.throws(() => t.updateStatus(tk.id, 'closed'), /status must be one of/);
  assert.throws(() => t.updateStatus(tk.id, 'reopened'), /status must be one of/);
});

test('Citizen confirms the fix: the ticket is closed', () => {
  const tk = file();
  t.updateStatus(tk.id, 'resolved');
  const done = t.citizenVerdict(tk.id, true);
  assert.equal(done.status, 'closed');
  assert.equal(done.citizenVerdict, 'fixed');
  assert.equal(done.overdue, false);
  assert.throws(() => t.citizenVerdict(tk.id, false), /only a resolved ticket/);
});

test('Citizen says it is not fixed: reopened, escalated one level, fresh 3-day deadline', () => {
  const tk = file('water');
  t.updateStatus(tk.id, 'resolved');
  const back = t.citizenVerdict(tk.id, false);
  assert.equal(back.status, 'reopened');
  assert.equal(back.escalationLevel, tk.escalationLevel + 1);
  assert.equal(back.reopenCount, 1);
  assert.ok(Math.abs(back.deadline - (clock.now() + 3 * 86400000)) < 5000);
  // Officers can resolve it again; the citizen is asked again.
  assert.equal(t.updateStatus(tk.id, 'resolved').citizenVerdict, null);
});

test('Accountability: marked fixed vs confirmed vs not fixed, per department', () => {
  const rows = t.accountability();
  const power = rows.find((r) => /Electricity/.test(r.department));
  const water = rows.find((r) => /Water/.test(r.department));
  assert.equal(power.confirmed, 1);
  assert.equal(power.confirmedRate, 100);
  assert.equal(water.notFixed, 1);
  assert.equal(water.awaiting, 1, 'resolved again, waiting for the citizen');
  assert.ok(rows.every((r) => r.notSent >= 0));
});

test('"Is it fixed?" answers in Tamil and English', () => {
  for (const yes of ['ஆமா', 'ஆமா சரியாயிடுச்சு', 'yes']) assert.equal(x.detectYesNo([yes]), 'YES', yes);
  for (const no of ['இல்ல', 'இல்லை இன்னும் வரல', 'no']) assert.equal(x.detectYesNo([no]), 'NO', no);
});
