'use strict';
// Ungal Kural — Express server: API routes + static citizen/dashboard pages.
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const { seedIfEmpty, resetAll } = require('./db');
const clock = require('./clock');
const tickets = require('./tickets');
const extract = require('./extract');
const llm = require('./llm');
const { verifyIdAgainstSpoken } = require('./idcheck');
const security = require('./security');
const notify = require('./notify');
const places = require('./places');
const { CATEGORIES, COMPLAINT_CATEGORIES, CERTIFICATES, STATUSES, OFFICER_STATUSES, SENT_VIA } = require('./catalog');

const PORT = Number(process.env.PORT) || 3000;

// "ai" only when an LLM key is provided; the app always works in "rules" mode without one.
const mode = () => (llm.enabled() ? 'ai' : 'rules');
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const AUDIO_DIR = path.join(PUBLIC_DIR, 'audio');

seedIfEmpty(clock.now());

const app = express();
app.disable('x-powered-by');
app.use(security.headers);
app.use(express.json({ limit: '50kb' }));
app.use(express.static(PUBLIC_DIR));

// ---------------------------------------------------------------- input cleaning

const badRequest = (message) => Object.assign(new Error(message), { status: 400, expose: true });

/** Up to 5 non-empty transcript alternatives, 500 characters each. */
function alternativesFrom(body) {
  const a = body && body.alternatives;
  if (!Array.isArray(a)) throw badRequest('alternatives must be an array of strings');
  const out = a.filter((s) => typeof s === 'string').map((s) => s.trim().slice(0, 500)).filter(Boolean).slice(0, 5);
  if (!out.length) throw badRequest('alternatives is empty');
  return out;
}

const str = (v, max) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
const phoneOrNull = (v) => (typeof v === 'string' ? extract.validPhone(v.replace(/\D/g, '')) : null);

/** Only known draft fields, with types and lengths checked. */
function cleanDraft(d) {
  const src = d && typeof d === 'object' ? d : {};
  const isCert = src.recordType === 'certificate';
  return {
    recordType: isCert ? 'certificate' : 'complaint',
    certificateType: isCert && CERTIFICATES[src.certificateType] ? src.certificateType : null,
    certificateName: isCert && src.certificateType === 'other' ? str(src.certificateName, 60) : null,
    applicantName: isCert ? str(src.applicantName, 60) : null,
    category: COMPLAINT_CATEGORIES.includes(src.category) ? src.category : null,
    ward: str(src.ward, 40),
    panchayat: str(src.panchayat, 60),
    landmark: str(src.landmark, 120),
    landmarkEn: str(src.landmarkEn, 120),
    durationDays: Number.isInteger(src.durationDays) && src.durationDays >= 0 && src.durationDays < 3650 ? src.durationDays : null,
    urgency: src.urgency === 'high' ? 'high' : 'normal',
    phone: phoneOrNull(src.phone),
    phonePartial: typeof src.phonePartial === 'string' && /^\d{0,12}$/.test(src.phonePartial) ? src.phonePartial : '',
    description: str(src.description, 1000) || '',
    language: ['ta', 'tanglish', 'en'].includes(src.language) ? src.language : null,
    district: typeof src.district === 'string' && places.districts().includes(src.district) ? src.district : null,
    districtOptions: Array.isArray(src.districtOptions)
      ? src.districtOptions.filter((d) => typeof d === 'string' && places.districts().includes(d)).slice(0, 8) : null,
  };
}

// ---------------------------------------------------------------- who may see a ticket

/** The citizen device's key for a ticket: X-Ticket-Key header, or `key` in the body or query. */
const keyFrom = (req) => req.get('X-Ticket-Key') || (req.body && typeof req.body.key === 'string' && req.body.key) || (typeof req.query.key === 'string' && req.query.key) || null;

/**
 * The ticket, for its citizen (the device holding its key) or a signed-in officer. Anyone else gets
 * the same "not found" as for a ticket that doesn't exist, so ticket numbers can't be probed.
 */
function ticketFor(req) {
  if (security.isOfficer(req)) return tickets.getTicket(req.params.id);
  return tickets.getTicketByKey(req.params.id, keyFrom(req));
}
const notFound = (res) => res.status(404).json({ error: 'ticket not found' });

/** Officer lists show phone numbers masked; the full number is on the ticket's own page. */
const masked = (t) => (t ? { ...t, phone: security.maskPhone(t.phone), phoneMasked: true } : t);

const EXPECTABLE = ['category', 'ward', 'district', 'landmark', 'phone', 'certificateType', 'applicantName', 'address'];

/** Keep only AI fields that would pass the same checks as a citizen's draft. */
function cleanAI(ai) {
  if (!ai || typeof ai !== 'object') return null;
  const ward = str(ai.ward, 40);
  return {
    category: COMPLAINT_CATEGORIES.includes(ai.category) ? ai.category : null,
    ward: ward && /^\d{1,3}$/.test(ward) ? String(Number(ward)) : null,
    panchayat: str(ai.panchayat, 60),
    landmark: str(ai.landmark, 120),
    landmarkEn: str(ai.landmarkEn, 120),
    durationDays: Number.isInteger(ai.durationDays) && ai.durationDays > 0 && ai.durationDays < 3650 ? ai.durationDays : null,
    urgency: ai.urgency === 'high' ? 'high' : null,
    phone: phoneOrNull(ai.phone),
  };
}

// ---------------------------------------------------------------- routes

app.get('/healthz', (_req, res) => {
  res.json({ ok: true, mode: mode() });
});

// ---------------------------------------------------------------- officer sign-in

app.post('/api/officer/login', security.limit('login', 8, 15 * 60 * 1000), (req, res) => {
  if (!security.login(req.body && req.body.pin, res)) return res.status(401).json({ error: 'wrong PIN' });
  res.json({ officer: true });
});

app.post('/api/officer/logout', (req, res) => {
  security.logout(req, res);
  res.json({ officer: false });
});

// The demo PIN is shown on the sign-in screen only while OFFICER_PIN is not set.
app.get('/api/officer/me', (req, res) => {
  res.json({ officer: security.isOfficer(req), demoPin: security.usingDemoPin ? security.DEMO_PIN : null, sms: notify.enabled() });
});

// Recorded Tamil clips present in public/audio (the citizen screen plays these when they exist).
app.get('/api/audio', (_req, res) => {
  let files = [];
  try { files = fs.readdirSync(AUDIO_DIR).filter((f) => /\.(mp3|m4a|ogg|wav|webm)$/i.test(f)); } catch { /* no folder */ }
  res.json({ files });
});

app.get('/api/catalog', (_req, res) => {
  const categories = Object.fromEntries(Object.entries(CATEGORIES).map(([k, c]) => [k, { en: c.en, ta: c.ta, department: c.dept, slaDays: c.slaDays }]));
  res.json({ categories, complaintCategories: COMPLAINT_CATEGORIES, certificates: CERTIFICATES, statuses: STATUSES, officerStatuses: OFFICER_STATUSES, sentVia: SENT_VIA });
});

// What was heard each turn, for user tests (`docker compose logs app`). Long digit runs (phone
// numbers) are masked. LOG_TURNS=off turns it off.
function logTurn(result, expecting, alternatives) {
  if (process.env.LOG_TURNS === 'off' || require.main !== module) return;
  const shown = alternatives.map((a) => JSON.stringify(String(a).replace(/\d[\d\s]{4,}\d/g, (m) => `${m.replace(/\s/g, '').slice(0, 2)}•••`))).join(' | ');
  console.log(`[parse] ${result}${expecting ? ` (asked: ${expecting})` : ''}: ${shown}`);
}

// One conversation turn: status question, or merge new details into the complaint draft.
app.post('/api/parse', security.limit('parse', 120, 60 * 1000), async (req, res) => {
  const alternatives = alternativesFrom(req.body);
  const expecting = EXPECTABLE.includes(req.body.expecting) ? req.body.expecting : null;
  const savedPhone = phoneOrNull(req.body.savedPhone);

  // The opening sentence, or the answer to "what's the problem?", can still be a status question
  // or a certificate request: the first thing heard is often misheard ("சுதேச விஷ் யூ இன்").
  const opening = !expecting || expecting === 'category';
  if (opening && extract.isStatusIntent(alternatives)) {
    // Only tickets this device holds keys for; otherwise the app asks for the phone and ticket number.
    return res.json({ intent: 'CHECK_STATUS', ticket: tickets.latestForKeys(req.body.myTickets) });
  }

  // "I need an income certificate": switch a fresh conversation to a certificate application.
  const incoming = cleanDraft(req.body.draft);
  let turnExpecting = expecting;
  if (opening && incoming.recordType === 'complaint' && !incoming.category && extract.isCertificateIntent(alternatives)) {
    incoming.recordType = 'certificate';
    turnExpecting = null; // now an opening request: take type, name, area and phone from it
    incoming.description = ''; // drop the misheard first attempt from the application
  }
  const isCert = incoming.recordType === 'certificate';
  // AI mode knows complaint fields only; certificate applications always use the rules.
  const ai = llm.enabled() && !isCert ? cleanAI(await llm.extractWithAI(alternatives, turnExpecting, incoming)) : null;
  const { draft, phoneNote, correction, place } = extract.parseTurn({
    alternatives, draft: incoming, expecting: turnExpecting, ai, typed: req.body.typed === true,
  });
  const missed = turnExpecting && !correction && extract.getMissing(draft)[0] === turnExpecting;
  // User test (30 Nov): "நேத்து ஃபைல் பண்ண கம்ப்ளைன்ட் ஓட ஸ்டேட்டஸ் சொல்லு" in the middle of another
  // conversation. A status question that answers nothing that was asked is a status question.
  if (missed && turnExpecting !== 'phone' && extract.isStatusIntent(alternatives)) {
    logTurn('status', turnExpecting, alternatives);
    return res.json({ intent: 'CHECK_STATUS', ticket: tickets.latestForKeys(req.body.myTickets) });
  }
  logTurn(missed ? 'missed' : 'ok', turnExpecting, alternatives);
  // Reuse this device's saved phone; it is read back in the summary, so the citizen still confirms it.
  if (!draft.phone && savedPhone) draft.phone = savedPhone;
  res.json({ intent: isCert ? 'APPLY_CERTIFICATE' : 'FILE_COMPLAINT', draft, missing: extract.getMissing(draft), phoneNote, correction: correction || null, place: place || (correction && correction.place) || null, engine: ai ? 'ai' : 'rules' });
});

// Read-back answer: "aama / seri / yes" files the ticket.
app.post('/api/confirm', security.limit('file', 10, 60 * 60 * 1000), (req, res) => {
  const alternatives = alternativesFrom(req.body);
  const draft = cleanDraft(req.body.draft);
  const confirmed = extract.detectYesNo(alternatives);
  if (confirmed !== 'YES') return res.json({ confirmed });
  const missing = extract.getMissing(draft);
  if (missing.length) throw badRequest(`draft is missing: ${missing.join(', ')}`);
  res.json({ confirmed, ticket: tickets.createTicket(draft) });
});

// Plain yes/no answer (used for the yes/no questions after two failed answers).
app.post('/api/yesno', (req, res) => {
  res.json({ answer: extract.detectYesNo(alternativesFrom(req.body)) });
});

// After "no": which field to change, or cancel the complaint.
app.post('/api/change', (req, res) => {
  res.json(extract.detectChange(alternativesFrom(req.body)));
});

// Status check from a device that doesn't hold the ticket's key: the phone number, then the
// ticket's 4-digit number. Both must match, so knowing someone's phone number is not enough.
// Step 1 answers the same whether or not that phone has tickets.
app.post('/api/status-by-voice', security.limit('status', 12, 10 * 60 * 1000), (req, res) => {
  const b = req.body || {};
  const phone = phoneOrNull(b.phone);
  if (!phone) {
    const heard = typeof b.typedPhone === 'string' ? phoneOrNull(b.typedPhone) : extract.extractPhone(alternativesFrom(b));
    return res.json({ phone: heard, needNumber: Boolean(heard) });
  }
  // "I forgot the number": the citizen names the place of the complaint instead.
  if (b.byPlace === true) {
    const ticket = tickets.claimByPlace(phone, alternativesFrom(b));
    if (ticket) tickets.markSeen(ticket.id);
    return res.json({ phone, ticket, notFound: !ticket });
  }
  const digits = typeof b.digits === 'string' && /^\d{4}$/.test(b.digits) ? b.digits : extract.extractTicketDigits(alternativesFrom(b));
  if (!digits) return res.json({ phone, digits: null, ticket: null, forgot: extract.isForgot(alternativesFrom(b)) });
  const ticket = tickets.claimTicket(phone, digits);
  if (ticket) tickets.markSeen(ticket.id);
  res.json({ phone, digits, ticket, notFound: !ticket });
});

// This device's newest ticket (by the keys it holds) and whether it changed since last heard.
app.post('/api/tickets/mine', (req, res) => {
  const mine = tickets.listForKeys(req.body && req.body.keys);
  const ticket = mine[0] || null;
  res.json({ ticket, unseenUpdate: Boolean(ticket && ticket.lastUpdateAt > ticket.lastSeenByCitizenAt), tickets: mine });
});

app.post('/api/tickets/:id/seen', (req, res) => {
  if (!ticketFor(req)) return notFound(res);
  tickets.markSeen(req.params.id);
  res.json({ ok: true });
});

// One ticket with its office's contact details (petition page): its citizen or an officer only.
app.get('/api/tickets/:id', (req, res) => {
  const ticket = ticketFor(req);
  if (!ticket) return notFound(res);
  res.json({ ticket, dept: ticket.office });
});

// Officials: move a ticket to the right department and/or fix its ward (keeps an audit note).
app.patch('/api/tickets/:id/redirect', security.officerOnly, (req, res) => {
  const b = req.body || {};
  const category = str(b.category ?? b.newCategory, 20);
  const ward = str(b.ward ?? b.newWard, 40);
  if (!category && !ward) throw badRequest('give a category and/or a ward');
  const ticket = tickets.redirectTicket(req.params.id, { category, ward, reason: str(b.reason, 200) || '' });
  if (!ticket) return res.status(404).json({ error: 'ticket not found' });
  res.json({ ticket });
});

// Certificate applications: compare text read from an ID card (OCR runs in the browser) with
// the spoken name and address. Only the result and a masked ID number are stored.
app.post('/api/tickets/:id/id-check', (req, res) => {
  const ticket = ticketFor(req);
  if (!ticket) return notFound(res);
  if (ticket.recordType !== 'certificate') throw badRequest('ID checks are for certificate applications only');
  const ocrText = req.body && req.body.ocrText;
  if (typeof ocrText !== 'string' || !ocrText.trim()) throw badRequest('ocrText must be a non-empty string');
  const report = verifyIdAgainstSpoken(ocrText, ticket);
  const updated = tickets.recordIdCheck(ticket.id, report.kycStatus, report.idRef);
  res.json({ report, ticket: updated });
});

app.get('/api/tickets', security.officerOnly, (req, res) => {
  const filters = {
    ward: str(req.query.ward, 60),
    category: CATEGORIES[req.query.category] ? req.query.category : null,
    status: STATUSES[req.query.status] ? req.query.status : null,
  };
  res.json({
    now: clock.now(), tickets: tickets.listTickets(filters).map(masked), clusters: tickets.findClusters(),
    accountability: tickets.accountability(), outbox: notify.recent(), sms: notify.enabled(),
  });
});

// Officials: record that the ticket was forwarded to the department (and its complaint number).
app.patch('/api/tickets/:id/sent', security.officerOnly, (req, res) => {
  const b = req.body || {};
  const ticket = tickets.markSent(req.params.id, { via: str(b.via, 20), ref: str(b.ref ?? b.officialRef, 60) });
  if (!ticket) return res.status(404).json({ error: 'ticket not found' });
  res.json({ ticket });
});

// Citizen: "is it really fixed?" after an officer marked the ticket resolved. Spoken yes/no or { fixed }.
app.post('/api/tickets/:id/verdict', (req, res) => {
  if (!ticketFor(req)) return notFound(res);
  const b = req.body || {};
  const answer = typeof b.fixed === 'boolean' ? (b.fixed ? 'YES' : 'NO') : extract.detectYesNo(alternativesFrom(b));
  if (answer === 'UNKNOWN') return res.json({ answer });
  const ticket = tickets.citizenVerdict(req.params.id, answer === 'YES');
  if (!ticket) return res.status(404).json({ error: 'ticket not found' });
  res.json({ answer, ticket });
});

app.patch('/api/tickets/:id', security.officerOnly, (req, res) => {
  const status = req.body && req.body.status;
  const ticket = tickets.updateStatus(req.params.id, status);
  if (!ticket) return res.status(404).json({ error: 'ticket not found' });
  res.json({ ticket });
});

// Demo clock: jump ahead (default 7 days) and escalate overdue tickets; or reset everything.
app.post('/api/demo/skip', security.officerOnly, (req, res) => {
  const days = Number.isInteger(req.body?.days) && req.body.days > 0 && req.body.days <= 60 ? req.body.days : 7;
  const now = clock.skipDays(days);
  res.json({ now, escalated: tickets.escalateOverdue() });
});

app.post('/api/demo/reset', security.officerOnly, (_req, res) => {
  resetAll();
  clock.reset();
  seedIfEmpty(clock.now());
  res.json({ now: clock.now(), escalated: 0 });
});

app.use('/api', (_req, res) => res.status(404).json({ error: 'not found' }));

app.use((err, _req, res, _next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: err.expose ? err.message : 'server error' });
});

// Deadlines are checked in real time too, not only when the demo clock is skipped.
const ESCALATION_CHECK_MS = 10 * 60 * 1000;
tickets.escalateOverdue();
setInterval(() => { try { tickets.escalateOverdue(); } catch (err) { console.error('[escalate]', err); } }, ESCALATION_CHECK_MS).unref();

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Ungal Kural running on http://localhost:${PORT} (mode: ${mode()})`);
    if (security.usingDemoPin) console.log(`Officer PIN: ${security.DEMO_PIN} (demo default; set OFFICER_PIN for real use)`);
    if (!notify.enabled()) console.log('SMS: no provider configured (SMS_WEBHOOK_URL), messages are kept in the outbox');
  });
}

module.exports = app;
