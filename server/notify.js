'use strict';
// SMS to the citizen when their ticket moves: filed, sent to the department, marked fixed (please
// confirm), reopened, escalated.
//
// No SMS provider is built in (they need a paid account and DLT-registered templates in India).
// Set SMS_WEBHOOK_URL to any HTTP endpoint that sends an SMS (your provider's API or a small relay):
// it receives POST {"to": "+91XXXXXXXXXX", "message": "...", "ticketId": "UKL-1234", "event": "filed"}
// with "Authorization: Bearer $SMS_WEBHOOK_TOKEN" when that is set. Without it, every message is kept
// in the outbox as "not_sent", so officers see exactly what the citizen was not told and can call them.
const { db } = require('./db');
const clock = require('./clock');
const { maskPhone } = require('./security');

const URL_ = process.env.SMS_WEBHOOK_URL && process.env.SMS_WEBHOOK_URL.trim();
const TOKEN = process.env.SMS_WEBHOOK_TOKEN && process.env.SMS_WEBHOOK_TOKEN.trim();
const enabled = () => Boolean(URL_);

// Short, plain messages: Tamil first, then English. No complaint details, only the number and status.
const MESSAGES = {
  filed: (t) => `உங்கள் குரல்: புகார் ${t.id} பதிவானது. Ungal Kural: complaint ${t.id} registered.`,
  sent: (t) => `உங்கள் குரல்: ${t.id} துறைக்கு அனுப்பப்பட்டது. Ungal Kural: ${t.id} sent to the department${t.officialRef ? ` (no. ${t.officialRef})` : ''}.`,
  resolved: (t) => `உங்கள் குரல்: ${t.id} சரிசெய்யப்பட்டதாகத் துறை சொல்கிறது. உண்மையா? செயலியில் சொல்லுங்கள். Ungal Kural: the department says ${t.id} is fixed. Is it? Tell us in the app.`,
  reopened: (t) => `உங்கள் குரல்: ${t.id} மீண்டும் திறக்கப்பட்டு மேலதிகாரிக்கு அனுப்பப்பட்டது. Ungal Kural: ${t.id} reopened and escalated.`,
  escalated: (t) => `உங்கள் குரல்: ${t.id} காலக்கெடு தாண்டியதால் மேலதிகாரிக்கு அனுப்பப்பட்டது. Ungal Kural: ${t.id} is overdue and was escalated.`,
};

const insert = db.prepare(`INSERT INTO outbox (ticket_id, event, to_phone, body, status, detail, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?)`);
const setStatus = db.prepare('UPDATE outbox SET status = ?, detail = ? WHERE id = ?');

async function deliver(id, phone, body, ticketId, event) {
  try {
    const res = await fetch(URL_, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}) },
      body: JSON.stringify({ to: `+91${phone}`, message: body, ticketId, event }),
      signal: AbortSignal.timeout(8000),
    });
    setStatus.run(res.ok ? 'sent' : 'failed', res.ok ? null : `provider answered HTTP ${res.status}`, id);
  } catch (err) {
    setStatus.run('failed', String(err.message || err).slice(0, 200), id);
  }
}

/** Queue (and, with a provider, send) the message for `event` about ticket `t`. Never throws. */
function notify(t, event) {
  try {
    if (!t || !t.phone || !MESSAGES[event]) return null;
    const body = MESSAGES[event](t);
    const status = enabled() ? 'queued' : 'not_sent';
    const detail = enabled() ? null : 'No SMS provider configured (SMS_WEBHOOK_URL)';
    const { lastInsertRowid } = insert.run(t.id, event, t.phone, body, status, detail, clock.now());
    if (enabled()) deliver(Number(lastInsertRowid), t.phone, body, t.id, event);
    return Number(lastInsertRowid);
  } catch (err) {
    console.error('[notify]', err);
    return null;
  }
}

/** Latest messages for the officers' dashboard, phone numbers masked. */
function recent(limit = 30) {
  return db.prepare('SELECT * FROM outbox ORDER BY id DESC LIMIT ?').all(limit).map((r) => ({
    id: r.id, ticketId: r.ticket_id, event: r.event, to: maskPhone(r.to_phone), body: r.body,
    status: r.status, detail: r.detail, createdAt: r.created_at,
  }));
}

module.exports = { notify, recent, enabled, MESSAGES };
