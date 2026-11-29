'use strict';
// Ticket creation, department routing, deadlines, escalation and clusters.
const { db, insertTicket } = require('./db');
const clock = require('./clock');
const {
  CATEGORIES, COMPLAINT_CATEGORIES, CERTIFICATES, STATUSES, OPEN_STATUSES, OFFICER_STATUSES, SENT_VIA, DAY_MS, ESCALATION_DAYS,
  deadlineDays, departmentFor,
} = require('./catalog');
const { officeFor } = require('./departments');
const { englishName, englishText } = require('./translit');

const KYC = {
  not_required: { en: 'Not required', ta: 'தேவையில்லை' },
  not_checked: { en: 'ID not checked yet', ta: 'அடையாள அட்டை சரிபார்க்கப்படவில்லை' },
  matched: { en: 'Name and address match the ID', ta: 'பெயரும் முகவரியும் பொருந்துகின்றன' },
  partial: { en: 'ID partly matches', ta: 'பகுதியாகப் பொருந்துகிறது' },
  not_matched: { en: 'ID does not match', ta: 'பொருந்தவில்லை' },
};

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
  const dept = departmentFor(row.category, row.certificate_type);
  const cert = CERTIFICATES[row.certificate_type];
  return {
    id: row.id,
    recordType: row.record_type || 'complaint',
    category: row.category,
    categoryLabel: { en: cat.en, ta: cat.ta },
    department: { en: dept.en, ta: dept.ta },
    office: officeFor(row.category, row.certificate_type),
    applicantName: row.applicant_name || null,
    applicantNameEn: englishName(row.applicant_name), // spelling for the English letter; the citizen checks it
    certificateType: row.certificate_type || null,
    certificateLabel: cert ? { en: cert.en, ta: cert.ta } : null,
    kycStatus: row.kyc_status || 'not_required',
    kycLabel: KYC[row.kyc_status] || KYC.not_required,
    idRef: row.id_ref || null,
    redirectNote: row.redirect_note || null,
    sentVia: row.sent_via || null,
    sentViaLabel: SENT_VIA[row.sent_via] || null,
    sentAt: row.sent_at || null,
    officialRef: row.official_ref || null,
    resolvedAt: row.resolved_at || null,
    citizenVerdict: row.citizen_verdict || null,
    reopenCount: row.reopen_count || 0,
    description: row.description,
    ward: row.ward,
    panchayat: row.panchayat,
    landmark: row.landmark,
    landmarkEn: row.landmark_en,
    addressEn: row.record_type === 'certificate' ? englishText(row.landmark) : null, // address spelled for the English letter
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

/**
 * Create a ticket from a complete draft: a complaint (department and deadline from the category)
 * or a certificate application (record type "certificate", Revenue / e-Sevai or the birth registrar).
 */
function createTicket(draft) {
  const isCert = draft.recordType === 'certificate';
  const certificateType = isCert && CERTIFICATES[draft.certificateType] ? draft.certificateType : null;
  const category = isCert ? 'certificate' : COMPLAINT_CATEGORIES.includes(draft.category) ? draft.category : 'other';
  const urgency = !isCert && draft.urgency === 'high' ? 'high' : 'normal';
  const t = clock.now();
  const id = newId();
  insertTicket.run(
    id, category, departmentFor(category, certificateType).en, draft.description || '',
    draft.ward || null, draft.panchayat || null, draft.landmark || null, draft.landmarkEn || null,
    Number.isInteger(draft.durationDays) ? draft.durationDays : null,
    urgency, draft.phone, draft.language || 'ta', 'filed',
    t, t + deadlineDays(category, urgency) * DAY_MS, t, t,
    isCert ? 'certificate' : 'complaint', isCert ? draft.applicantName || null : null, certificateType,
    isCert ? 'not_checked' : 'not_required',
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

const badRequest = (m, status = 400) => Object.assign(new Error(m), { status, expose: true });

/** Officials set filed / in progress / resolved. Marking resolved asks the citizen to confirm. */
function updateStatus(id, status) {
  if (!OFFICER_STATUSES.includes(status)) throw badRequest(`status must be one of: ${OFFICER_STATUSES.join(', ')}`);
  const t = clock.now();
  const res = status === 'resolved'
    ? db.prepare('UPDATE tickets SET status = ?, last_update_at = ?, resolved_at = ?, citizen_verdict = NULL WHERE id = ?').run(status, t, t, id)
    : db.prepare('UPDATE tickets SET status = ?, last_update_at = ? WHERE id = ?').run(status, t, id);
  return res.changes ? getTicket(id) : null;
}

/**
 * An official records that the ticket was forwarded to the department, how, and the department's
 * own complaint number when there is one (it can be added later). A registered ticket becomes "sent".
 */
function markSent(id, { via, ref = null } = {}) {
  const row = db.prepare('SELECT status FROM tickets WHERE id = ?').get(id);
  if (!row) return null;
  if (!SENT_VIA[via]) throw badRequest(`via must be one of: ${Object.keys(SENT_VIA).join(', ')}`);
  const officialRef = ref ? String(ref).trim().slice(0, 60) || null : null;
  const t = clock.now();
  db.prepare(`
    UPDATE tickets
    SET sent_via = ?, sent_at = COALESCE(sent_at, ?), official_ref = COALESCE(?, official_ref),
        status = CASE WHEN status = 'filed' THEN 'sent' ELSE status END, last_update_at = ?
    WHERE id = ?
  `).run(via, t, officialRef, t, id);
  return getTicket(id);
}

/**
 * The citizen's answer to "is it really fixed?" after an officer marked it resolved.
 * Fixed: "closed". Not fixed: "reopened", one level up, with a fresh short deadline.
 */
function citizenVerdict(id, fixed) {
  const row = db.prepare('SELECT status FROM tickets WHERE id = ?').get(id);
  if (!row) return null;
  if (row.status !== 'resolved') throw badRequest('only a resolved ticket can be confirmed or reopened', 409);
  const t = clock.now();
  if (fixed) {
    db.prepare(`UPDATE tickets SET status = 'closed', citizen_verdict = 'fixed', verdict_at = ?, last_update_at = ?,
      last_seen_by_citizen_at = ? WHERE id = ?`).run(t, t, t, id);
  } else {
    db.prepare(`UPDATE tickets SET status = 'reopened', citizen_verdict = 'not_fixed', verdict_at = ?,
      reopen_count = reopen_count + 1, escalation_level = escalation_level + 1, deadline = ?,
      last_update_at = ?, last_seen_by_citizen_at = ? WHERE id = ?`).run(t, t + ESCALATION_DAYS * DAY_MS, t, t, id);
  }
  return getTicket(id);
}

/**
 * Per department: tickets officers marked fixed, how many citizens confirmed, how many citizens
 * said were not fixed, how many still await an answer, and open tickets not yet sent.
 */
function accountability() {
  return db.prepare(`
    SELECT department,
      SUM(resolved_at IS NOT NULL OR citizen_verdict IS NOT NULL OR status IN ('resolved', 'closed')) AS claimed,
      SUM(citizen_verdict = 'fixed') AS confirmed,
      SUM(reopen_count > 0) AS notFixed,
      SUM(status = 'resolved') AS awaiting,
      SUM(sent_at IS NULL AND status IN (${OPEN_SQL})) AS notSent
    FROM tickets GROUP BY department
    ORDER BY claimed DESC, department
  `).all().map((r) => {
    const n = (v) => Number(v) || 0;
    const answered = n(r.confirmed) + n(r.notFixed);
    return {
      department: r.department, claimed: n(r.claimed), confirmed: n(r.confirmed), notFixed: n(r.notFixed),
      awaiting: n(r.awaiting), notSent: n(r.notSent),
      confirmedRate: answered ? Math.round((100 * n(r.confirmed)) / answered) : null,
    };
  });
}

function markSeen(id) {
  db.prepare('UPDATE tickets SET last_seen_by_citizen_at = ? WHERE id = ?').run(clock.now(), id);
}

/** Areas with 5+ open tickets in the same category. */
function findClusters(min = 5) {
  return db.prepare(`
    SELECT COALESCE(ward, panchayat) AS area, category, COUNT(*) AS count
    FROM tickets
    WHERE status IN (${OPEN_SQL}) AND record_type = 'complaint' AND COALESCE(ward, panchayat) IS NOT NULL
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

/**
 * Officials move a ticket to the right department and/or fix its ward. The ticket gets status
 * "redirected", a fresh deadline for its (new) department, and an audit note that keeps history.
 * Certificate applications can have their ward fixed but cannot become complaints.
 */
function redirectTicket(id, { category = null, ward = null, reason = '' } = {}) {
  const row = db.prepare('SELECT * FROM tickets WHERE id = ?').get(id);
  if (!row) return null;
  const bad = (m) => Object.assign(new Error(m), { status: 400, expose: true });
  if (category && (row.record_type !== 'complaint' || !COMPLAINT_CATEGORIES.includes(category))) {
    throw bad(row.record_type !== 'complaint'
      ? 'a certificate application cannot be moved to a complaint department'
      : `category must be one of: ${COMPLAINT_CATEGORIES.join(', ')}`);
  }
  const newWard = ward ? String(ward).trim().replace(/^ward\s*/i, '').slice(0, 40) : null;
  const newCategory = category || row.category;
  const changes = [];
  if (newCategory !== row.category) changes.push(`${CATEGORIES[row.category]?.en || row.category} → ${CATEGORIES[newCategory].en}`);
  const oldArea = row.ward ? `Ward ${row.ward}` : row.panchayat || 'no area';
  if (newWard && newWard !== row.ward) changes.push(`${oldArea} → Ward ${newWard}`);
  if (!changes.length) throw bad('nothing to change: give a different category or ward');

  const t = clock.now();
  const date = new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const note = `${date}: ${changes.join(', ')}${reason ? ` (${String(reason).trim().slice(0, 200)})` : ''}`;
  db.prepare(`
    UPDATE tickets
    SET category = ?, department = ?, ward = COALESCE(?, ward), status = 'redirected', deadline = ?,
        last_update_at = ?, redirect_note = CASE WHEN redirect_note IS NULL THEN ? ELSE redirect_note || ' · ' || ? END
    WHERE id = ?
  `).run(newCategory, departmentFor(newCategory, row.certificate_type).en, newWard,
    t + deadlineDays(newCategory, row.urgency) * DAY_MS, t, note, note, id);
  return getTicket(id);
}

/** Store the result of an ID check (only the status and a masked ID number, never the image or text). */
function recordIdCheck(id, kycStatus, idRef) {
  if (!KYC[kycStatus]) throw new Error('unknown kyc status');
  db.prepare('UPDATE tickets SET kyc_status = ?, id_ref = ? WHERE id = ?').run(kycStatus, idRef, id);
  return getTicket(id);
}

module.exports = {
  redirectTicket, recordIdCheck, KYC, markSent, citizenVerdict, accountability,
  createTicket, getTicket, latestByPhone, listTickets, updateStatus, markSeen, findClusters, escalateOverdue,
};
