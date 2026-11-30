'use strict';
// Complaint categories, departments, deadlines and statuses (plan §5b).

const DAY_MS = 24 * 60 * 60 * 1000;
const ESCALATION_DAYS = 3;

const CATEGORIES = {
  water: {
    en: 'Water supply', ta: 'குடிநீர்',
    dept: { en: 'Water Supply — Local Body / TWAD Board', ta: 'குடிநீர் வழங்கல் துறை' },
    slaDays: 3,
  },
  drainage: {
    en: 'Drainage / sewage', ta: 'சாக்கடை',
    dept: { en: 'Local Body — Drainage', ta: 'உள்ளாட்சி வடிகால் பிரிவு' },
    slaDays: 3,
  },
  streetlight: {
    en: 'Streetlight / electricity', ta: 'தெருவிளக்கு / மின்சாரம்',
    dept: { en: 'Electricity Distribution (TNPDCL)', ta: 'மின்சார வாரியம்' },
    slaDays: 2,
  },
  garbage: {
    en: 'Garbage', ta: 'குப்பை',
    dept: { en: 'Local Body — Solid Waste Management', ta: 'திடக்கழிவு மேலாண்மை' },
    slaDays: 2,
  },
  roads: {
    en: 'Roads / potholes', ta: 'சாலை',
    dept: { en: 'Local Body — Roads', ta: 'சாலைகள் பிரிவு' },
    slaDays: 7,
  },
  pension: {
    en: 'Pension', ta: 'பென்ஷன்',
    dept: { en: 'Revenue Department — Social Security Scheme', ta: 'வருவாய்த் துறை சமூகப் பாதுகாப்புத் திட்டம்' },
    slaDays: 7,
  },
  other: {
    en: 'Other', ta: 'மற்றவை',
    dept: { en: 'Local Body — General Grievances', ta: 'உள்ளாட்சி அலுவலகம்' },
    slaDays: 7,
  },
  // Certificate applications (record type "certificate"); never part of cluster alerts.
  certificate: {
    en: 'Certificate application', ta: 'சான்றிதழ் விண்ணப்பம்',
    dept: { en: 'Revenue Department / e-Sevai', ta: 'வருவாய்த் துறை / இ-சேவை' },
    slaDays: 7,
  },
};

/** Complaint categories only (what a citizen's problem can be, and what a ticket can be moved to). */
const COMPLAINT_CATEGORIES = Object.keys(CATEGORIES).filter((k) => k !== 'certificate');

/** Revenue certificates that can be applied for by voice. `dept` overrides the certificate category's. */
const CERTIFICATES = {
  community: { en: 'Community certificate', ta: 'சாதிச் சான்றிதழ்' },
  nativity: { en: 'Nativity certificate', ta: 'இருப்பிடச் சான்றிதழ்' },
  income: { en: 'Income certificate', ta: 'வருமானச் சான்றிதழ்' },
  birth: {
    en: 'Birth certificate', ta: 'பிறப்புச் சான்றிதழ்',
    dept: { en: 'Local Body — Registrar of Births and Deaths', ta: 'உள்ளாட்சி — பிறப்பு இறப்பு பதிவாளர்' },
  },
  obc: { en: 'OBC certificate (central government)', ta: 'ஓபிசி (இதர பிற்படுத்தப்பட்டோர்) சான்றிதழ்' },
  first_graduate: { en: 'First graduate certificate', ta: 'முதல் பட்டதாரி சான்றிதழ்' },
  legal_heir: { en: 'Legal heir certificate', ta: 'வாரிசுச் சான்றிதழ்' },
  // Any other certificate the citizen names ("solvency certificate"): kept in their words.
  other: { en: 'Other certificate', ta: 'பிற சான்றிதழ்' },
};

// "Registered" is not "sent": a ticket reaches the department only when an official forwards it
// (email, helpline, portal or in person) and records how. "Resolved" is the officer's claim; only
// the citizen can close a ticket ("closed") or reopen it ("reopened").
const STATUSES = {
  filed: { en: 'Registered, not yet sent', ta: 'பதிவானது, துறைக்கு இன்னும் அனுப்பவில்லை' },
  sent: { en: 'Sent to department', ta: 'துறைக்கு அனுப்பப்பட்டது' },
  in_progress: { en: 'In progress', ta: 'வேலை நடக்கிறது' },
  resolved: { en: 'Resolved, awaiting citizen', ta: 'சரி செய்ததாக அதிகாரி சொல்கிறார்' },
  closed: { en: 'Fixed, confirmed by citizen', ta: 'சரியானது, நீங்கள் உறுதி செய்தீர்கள்' },
  reopened: { en: 'Reopened: citizen says not fixed', ta: 'இன்னும் சரியாகவில்லை, மீண்டும் திறக்கப்பட்டது' },
  escalated: { en: 'Escalated', ta: 'மேல் அதிகாரிக்கு அனுப்பப்பட்டது' },
  redirected: { en: 'Redirected', ta: 'சரியான துறைக்கு மாற்றப்பட்டது' },
};

const OPEN_STATUSES = ['filed', 'sent', 'in_progress', 'escalated', 'redirected', 'reopened'];
/** Statuses an official may set directly; "closed" and "reopened" come only from the citizen. */
const OFFICER_STATUSES = ['filed', 'in_progress', 'resolved'];
/** How a ticket was forwarded to the department. */
const SENT_VIA = {
  email: { en: 'email', ta: 'மின்னஞ்சல்' },
  helpline: { en: 'helpline call', ta: 'உதவி எண் அழைப்பு' },
  portal: { en: 'official portal', ta: 'அரசு இணையதளம்' },
  in_person: { en: 'in person', ta: 'நேரில்' },
  integration: { en: 'department system', ta: 'துறை அமைப்பு' },
};

/** Department for a ticket: the certificate's own office when it has one, else the category's. */
function departmentFor(category, certificateType) {
  const cert = category === 'certificate' && CERTIFICATES[certificateType];
  return (cert && cert.dept) || (CATEGORIES[category] || CATEGORIES.other).dept;
}

/** Days until the deadline: the category's SLA, halved (min 1) when urgent. */
function deadlineDays(category, urgency) {
  const sla = (CATEGORIES[category] || CATEGORIES.other).slaDays;
  return urgency === 'high' ? Math.max(1, Math.ceil(sla / 2)) : sla;
}

module.exports = {
  DAY_MS, ESCALATION_DAYS, CATEGORIES, COMPLAINT_CATEGORIES, CERTIFICATES, STATUSES, OPEN_STATUSES, OFFICER_STATUSES, SENT_VIA,
  deadlineDays, departmentFor,
};
