'use strict';
// SQLite via the built-in node:sqlite module (no native build step).
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { CATEGORIES, DAY_MS, deadlineDays } = require('./catalog');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'ungal-kural.db');
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS tickets (
    id                      TEXT PRIMARY KEY,
    category                TEXT NOT NULL,
    department              TEXT NOT NULL,
    description             TEXT NOT NULL DEFAULT '',
    ward                    TEXT,
    panchayat               TEXT,
    landmark                TEXT,
    landmark_en             TEXT,
    duration_days           INTEGER,
    urgency                 TEXT NOT NULL DEFAULT 'normal',
    phone                   TEXT NOT NULL,
    language                TEXT NOT NULL DEFAULT 'ta',
    status                  TEXT NOT NULL DEFAULT 'filed',
    created_at              INTEGER NOT NULL,
    deadline                INTEGER NOT NULL,
    escalation_level        INTEGER NOT NULL DEFAULT 0,
    last_update_at          INTEGER NOT NULL,
    last_seen_by_citizen_at INTEGER NOT NULL,
    record_type             TEXT NOT NULL DEFAULT 'complaint',
    applicant_name          TEXT,
    certificate_type        TEXT,
    kyc_status              TEXT NOT NULL DEFAULT 'not_required',
    id_ref                  TEXT,
    redirect_note           TEXT,
    sent_via                TEXT,
    sent_at                 INTEGER,
    official_ref            TEXT,
    resolved_at             INTEGER,
    citizen_verdict         TEXT,
    verdict_at              INTEGER,
    reopen_count            INTEGER NOT NULL DEFAULT 0
  );

  CREATE INDEX IF NOT EXISTS idx_tickets_phone ON tickets (phone, created_at);

  -- Messages to citizens (SMS). Sent through SMS_WEBHOOK_URL when configured, otherwise kept as
  -- "not_sent" so officers can see what would have gone out and call the citizen instead.
  CREATE TABLE IF NOT EXISTS outbox (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_id   TEXT NOT NULL,
    event       TEXT NOT NULL,
    to_phone    TEXT NOT NULL,
    body        TEXT NOT NULL,
    status      TEXT NOT NULL,
    detail      TEXT,
    created_at  INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS meta (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

// Databases created before certificates and redirects existed: add the new columns.
const NEW_COLUMNS = {
  record_type: "TEXT NOT NULL DEFAULT 'complaint'",
  applicant_name: 'TEXT',
  certificate_type: 'TEXT',
  kyc_status: "TEXT NOT NULL DEFAULT 'not_required'",
  id_ref: 'TEXT',
  redirect_note: 'TEXT',
  sent_via: 'TEXT',
  sent_at: 'INTEGER',
  official_ref: 'TEXT',
  resolved_at: 'INTEGER',
  citizen_verdict: 'TEXT',
  verdict_at: 'INTEGER',
  reopen_count: 'INTEGER NOT NULL DEFAULT 0',
  access_key_hash: 'TEXT', // sha-256 of the citizen device's key; the key itself is never stored
  district: 'TEXT',
  place_kind: 'TEXT', // village_panchayat | town_panchayat | municipality | corporation
  place_en: 'TEXT',
  block: 'TEXT',
  certificate_name: 'TEXT', // the citizen's own words for an "other" certificate
};
const haveColumns = new Set(db.prepare('PRAGMA table_info(tickets)').all().map((c) => c.name));
for (const [name, type] of Object.entries(NEW_COLUMNS)) {
  if (!haveColumns.has(name)) db.exec(`ALTER TABLE tickets ADD COLUMN ${name} ${type}`);
}

// Four open water complaints in Ward 12, so a live complaint becomes the 5th and
// triggers the cluster alert, plus two from other wards to fill the dashboard.
const SEED = [
  { id: 'UKL-1201', category: 'water', ward: '12', landmark: 'கோவில் பின்னாடி தெரு', landmarkEn: 'street behind the temple',
    description: 'மூணு நாளா தண்ணி வரல', durationDays: 3, daysAgo: 2, status: 'filed', phone: '9000000001', language: 'ta' },
  { id: 'UKL-1202', category: 'water', ward: '12', landmark: 'பள்ளி எதிரே', landmarkEn: 'opposite the school',
    description: 'Pipe leak, water not coming for a week', durationDays: 7, daysAgo: 1.5, status: 'in_progress', phone: '9000000002', language: 'en' },
  { id: 'UKL-1203', category: 'water', ward: '12', landmark: 'ரேஷன் கடை பக்கத்துல', landmarkEn: 'near the ration shop',
    description: 'Thanni varala rendu naala', durationDays: 2, daysAgo: 1, status: 'filed', phone: '9000000003', language: 'tanglish' },
  { id: 'UKL-1204', category: 'water', ward: '12', landmark: 'பஸ் ஸ்டாண்ட் அருகில்', landmarkEn: 'near the bus stand',
    description: 'Kudineer konjam thaan varudhu, low pressure', durationDays: 5, daysAgo: 0.5, status: 'filed', phone: '9000000004', language: 'tanglish' },
  { id: 'UKL-0501', category: 'streetlight', ward: '5', landmark: 'சர்ச் எதிரே', landmarkEn: 'opposite the church',
    description: 'Theru vilakku eriyala', durationDays: 10, daysAgo: 1, status: 'in_progress', phone: '9000000005', language: 'tanglish' },
  { id: 'UKL-0802', category: 'garbage', ward: '8', landmark: 'மார்க்கெட் பக்கத்துல', landmarkEn: 'near the market',
    description: 'குப்பை ஒரு வாரமா எடுக்கல', durationDays: 7, daysAgo: 1, status: 'filed', phone: '9000000006', language: 'ta' },
];

const insertTicket = db.prepare(`
  INSERT INTO tickets (id, category, department, description, ward, panchayat, landmark, landmark_en,
    duration_days, urgency, phone, language, status, created_at, deadline, escalation_level,
    last_update_at, last_seen_by_citizen_at, record_type, applicant_name, certificate_type, kyc_status)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)
`);

/** Seed demo tickets on first start only (when the table is empty). Safe to call repeatedly. */
function seedIfEmpty(now) {
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM tickets').get();
  if (n > 0) return 0;
  db.exec('BEGIN');
  try {
    for (const s of SEED) {
      const created = Math.round(now - s.daysAgo * DAY_MS);
      const deadline = created + deadlineDays(s.category, 'normal') * DAY_MS;
      insertTicket.run(s.id, s.category, CATEGORIES[s.category].dept.en, s.description, s.ward, null,
        s.landmark, s.landmarkEn, s.durationDays, 'normal', s.phone, s.language, s.status,
        created, deadline, created, created, 'complaint', null, null, 'not_required');
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return SEED.length;
}

/** Delete all tickets and stored settings (used by the demo reset). */
function resetAll() {
  db.exec('DELETE FROM tickets; DELETE FROM meta; DELETE FROM outbox;');
}

module.exports = { db, insertTicket, seedIfEmpty, resetAll };
