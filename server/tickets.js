'use strict';
// Ticket creation, department routing, deadlines, escalation and clusters.
const { db, insertTicket } = require('./db');
const clock = require('./clock');
const {
  CATEGORIES, STATUSES, OPEN_STATUSES, DAY_MS, ESCALATION_DAYS, deadlineDays,
} = require('./catalog');

const OPEN_SQL = OPEN_STATUSES.map((s) => `'${s}'`).join(', ');

function newId() {
  for (;;) {
    const id = `UKL-${1000 + Math.floor(Math.random() * 9000)}`;
    if (!db.prepare('SELECT 1 FROM tickets WHERE id = ?').get(id)) return id;
  }
}

/** Database row → API object, with Tamil/English labels attached. */
function toTicket(row) {
  if (!row) return null;
  const cat = CATEGORIES[row.category] || CATEGORIES.other;
  return {
    id: row.id,
    category: row.category,
    categoryLabel: { en: cat.en, ta: cat.ta },
    department: { en: cat.dept.en, ta: cat.dept.ta },
    description: row.description,
    ward: row.ward,
    panchayat: row.panchayat,
    landmark: row.landmark,
    landmarkEn: row.landmark_en,
    durationDays: row.duration_days,
    urgency: row.urgency,
    phone: row.phone,
    language: row.language,
    status: row.status,
    statusLabel: STATUSES[row.status] || { en: row.status, ta: row.status },
    createdAt: row.created_at,
    deadline: row.deadline,
    overdue: OPEN_STATUSES.includes(row.status) && row.deadline < clock.now(),
    escalationLevel: row.escalation_level,
    lastUpdateAt: row.last_update_at,
    lastSeenByCitizenAt: row.last_seen_by_citizen_at,
  };
}

function getTicket(id) {
  return toTicket(db.prepare('SELECT * FROM tickets WHERE id = ?').get(id));
}

/** Create a ticket from a complete draft. Department and deadline come from the category. */
function createTicket(draft) {
  const category = CATEGORIES[draft.category] ? draft.category : 'other';
  const urgency = draft.urgency === 'high' ? 'high' : 'normal';
  const t = clock.now();
  const id = newId();
  insertTicket.run(
    id, category, CATEGORIES[category].dept.en, draft.description || '',
    draft.ward || null, draft.panchayat || null, draft.landmark || null, draft.landmarkEn || null,
    Number.isInteger(draft.durationDays) ? draft.durationDays : null,
    urgency, draft.phone, draft.language || 'ta', 'filed',
    t, t + deadlineDays(category, urgency) * DAY_MS, t, t,
  );
  return getTicket(id);
}

function latestByPhone(phone) {
  return toTicket(db.prepare(
    'SELECT * FROM tickets WHERE phone = ? ORDER BY created_at DESC LIMIT 1',
  ).get(phone));
}

function listTickets({ ward, category, status } = {}) {
  const where = [];
  const args = [];
  if (ward) { where.push('(ward = ? OR panchayat = ?)'); args.push(ward, ward); }
  if (category) { where.push('category = ?'); args.push(category); }
  if (status) { where.push('status = ?'); args.push(status); }
  const sql = `SELECT * FROM tickets ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
               ORDER BY created_at DESC`;
  return db.prepare(sql).all(...args).map(toTicket);
}

function updateStatus(id, status) {
  if (!STATUSES[status]) throw Object.assign(new Error('unknown status'), { status: 400, expose: true });
  const res = db.prepare('UPDATE tickets SET status = ?, last_update_at = ? WHERE id = ?')
    .run(status, clock.now(), id);
  return res.changes ? getTicket(id) : null;
}

function markSeen(id) {
  db.prepare('UPDATE tickets SET last_seen_by_citizen_at = ? WHERE id = ?').run(clock.now(), id);
}

/** Areas with 5+ open tickets in the same category. */
function findClusters(min = 5) {
  return db.prepare(`
    SELECT COALESCE(ward, panchayat) AS area, category, COUNT(*) AS count
    FROM tickets
    WHERE status IN (${OPEN_SQL}) AND COALESCE(ward, panchayat) IS NOT NULL
    GROUP BY area, category
    HAVING COUNT(*) >= ?
    ORDER BY count DESC
  `).all(min).map((r) => ({
    area: r.area,
    category: r.category,
    categoryLabel: { en: CATEGORIES[r.category]?.en || r.category, ta: CATEGORIES[r.category]?.ta || r.category },
    count: r.count,
  }));
}

/** Escalate every open ticket past its deadline: new level, new 3-day deadline. */
function escalateOverdue() {
  const t = clock.now();
  const res = db.prepare(`
    UPDATE tickets
    SET status = 'escalated', escalation_level = escalation_level + 1,
        deadline = ?, last_update_at = ?
    WHERE status IN (${OPEN_SQL}) AND deadline < ?
  `).run(t + ESCALATION_DAYS * DAY_MS, t, t);
  return Number(res.changes);
}

module.exports = {
  createTicket, getTicket, latestByPhone, listTickets, updateStatus, markSeen, findClusters, escalateOverdue,
};
