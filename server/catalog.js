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
};

const STATUSES = {
  filed: { en: 'Filed', ta: 'பதிவு செய்யப்பட்டது' },
  in_progress: { en: 'In progress', ta: 'வேலை நடக்கிறது' },
  resolved: { en: 'Resolved', ta: 'சரி செய்யப்பட்டது' },
  escalated: { en: 'Escalated', ta: 'மேல் அதிகாரிக்கு அனுப்பப்பட்டது' },
};

const OPEN_STATUSES = ['filed', 'in_progress', 'escalated'];

/** Days until the deadline: the category's SLA, halved (min 1) when urgent. */
function deadlineDays(category, urgency) {
  const sla = (CATEGORIES[category] || CATEGORIES.other).slaDays;
  return urgency === 'high' ? Math.max(1, Math.ceil(sla / 2)) : sla;
}

module.exports = { DAY_MS, ESCALATION_DAYS, CATEGORIES, STATUSES, OPEN_STATUSES, deadlineDays };
