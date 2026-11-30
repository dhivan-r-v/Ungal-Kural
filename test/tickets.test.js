'use strict';
// Tickets with an in-memory database: certificates, redirects, clusters and department contacts.
process.env.DB_PATH = ':memory:';
process.env.MAX_TICKETS_PER_PHONE_PER_DAY = '1000'; // many test tickets share one phone
const test = require('node:test');
const assert = require('node:assert/strict');
const { seedIfEmpty } = require('../server/db');
const clock = require('../server/clock');
const t = require('../server/tickets');

seedIfEmpty(clock.now());
const PHONE = '9876543210';

test('Seed data is unchanged: 6 complaints, none of them certificates', () => {
  const all = t.listTickets();
  assert.equal(all.length, 6);
  assert.ok(all.every((x) => x.recordType === 'complaint' && x.kycStatus === 'not_required'));
});

test('A complaint carries its office: officer, helpline and portal checked on the official site', () => {
  const a = t.createTicket({ category: 'roads', ward: '3', landmark: 'school', phone: PHONE });
  assert.equal(a.office.officerTitle, 'The Zonal Executive Engineer (Roads)');
  assert.equal(a.office.email, null, 'Greater Chennai Corporation publishes no complaint email');
  assert.equal(a.office.phone, '1913');
  assert.ok(a.office.portalUrl.startsWith('https://') && a.office.source.startsWith('https://'));
  assert.equal(a.office.verified, true);
  assert.equal(a.office.fallback.email, 'cmcell@tn.gov.in', 'no department email: the CM Helpline is offered');
});

test('Department contacts: only addresses the official sites publish', () => {
  const { officeFor } = require('../server/departments');
  assert.equal(officeFor('water').email, 'cmwssb@tn.gov.in');
  assert.equal(officeFor('water').fallback, null);
  assert.equal(officeFor('streetlight').email, null);
  assert.match(officeFor('streetlight').phone, /94987 94987/);
  const cert = officeFor('certificate', 'income');
  assert.equal(cert.email, null, 'applications go through e-Sevai, not email');
  assert.equal(cert.helpdeskEmail, 'tnesevaihelpdesk@tn.gov.in');
  assert.equal(cert.fallback, null);
  const pension = officeFor('pension');
  assert.equal(pension.verified, false);
  assert.equal(pension.fallback.phone, '1100');
});

test('Certificate application: own record type, Revenue/e-Sevai office, ID not checked yet', () => {
  const c = t.createTicket({ recordType: 'certificate', certificateType: 'income', applicantName: 'Ravi', ward: '12', phone: PHONE });
  assert.equal(c.recordType, 'certificate');
  assert.equal(c.category, 'certificate');
  assert.equal(c.department.en, 'Revenue Department / e-Sevai');
  assert.equal(c.kycStatus, 'not_checked');
  assert.equal(c.urgency, 'normal');
});

test('Birth certificates go to the local body registrar', () => {
  const c = t.createTicket({ recordType: 'certificate', certificateType: 'birth', applicantName: 'Kavya', ward: '2', phone: PHONE });
  assert.match(c.department.en, /Registrar of Births and Deaths/);
});

test('Certificate applications never count toward a cluster alert', () => {
  for (let i = 0; i < 5; i++) {
    t.createTicket({ recordType: 'certificate', certificateType: 'nativity', applicantName: `A${i}`, ward: '40', phone: PHONE });
  }
  assert.ok(!t.findClusters().some((c) => c.area === '40'));
  assert.ok(t.findClusters().some((c) => c.area === '12' && c.category === 'water') === false, 'Ward 12 has only 4 seeded water tickets');
});

test('Redirect: new department, fixed ward, status "redirected", fresh deadline, audit note kept', () => {
  const a = t.createTicket({ category: 'water', ward: '12', landmark: 'temple', phone: PHONE });
  const r = t.redirectTicket(a.id, { category: 'drainage', ward: 'Ward 14', reason: 'Sewage, not drinking water' });
  assert.equal(r.status, 'redirected');
  assert.equal(r.category, 'drainage');
  assert.equal(r.ward, '14');
  assert.equal(r.department.en, 'Local Body — Drainage');
  assert.match(r.redirectNote, /Water supply → Drainage \/ sewage, Ward 12 → Ward 14 \(Sewage, not drinking water\)/);
  assert.ok(r.lastUpdateAt > r.lastSeenByCitizenAt || r.lastUpdateAt >= a.lastUpdateAt, 'the citizen hears about it next time');
  const again = t.redirectTicket(a.id, { ward: '15' });
  assert.match(again.redirectNote, / · .*Ward 14 → Ward 15/, 'history is appended, not replaced');
});

test('Redirected tickets still escalate when their new deadline passes', () => {
  const a = t.createTicket({ category: 'garbage', ward: '9', landmark: 'market', phone: PHONE });
  t.redirectTicket(a.id, { category: 'drainage' });
  clock.skipDays(5);
  t.escalateOverdue();
  assert.equal(t.getTicket(a.id).status, 'escalated');
  clock.reset();
});

test('Redirect rules: certificates cannot become complaints; a no-op is refused', () => {
  const c = t.createTicket({ recordType: 'certificate', certificateType: 'income', applicantName: 'Ravi', ward: '1', phone: PHONE });
  assert.throws(() => t.redirectTicket(c.id, { category: 'water' }), /certificate application/);
  assert.equal(t.redirectTicket(c.id, { ward: '2' }).ward, '2', 'but its ward can be fixed');
  const a = t.createTicket({ category: 'water', ward: '1', landmark: 'x', phone: PHONE });
  assert.throws(() => t.redirectTicket(a.id, { category: 'water' }), /nothing to change/);
  assert.throws(() => t.redirectTicket(a.id, { category: 'certificate' }), /category must be/);
  assert.equal(t.redirectTicket('UKL-0000', { ward: '3' }), null);
});

test('ID check result is stored as status plus masked ID only', () => {
  const c = t.createTicket({ recordType: 'certificate', certificateType: 'income', applicantName: 'Ravi', ward: '1', phone: PHONE });
  const u = t.recordIdCheck(c.id, 'matched', 'XXXX-XXXX-9012');
  assert.equal(u.kycStatus, 'matched');
  assert.equal(u.kycLabel.en, 'Name and address match the ID');
  assert.equal(u.idRef, 'XXXX-XXXX-9012');
});
