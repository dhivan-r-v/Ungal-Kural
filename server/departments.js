'use strict';
// Where a petition is addressed: officer, office, and the department's official channels.
// Deadlines (SLA days) stay in catalog.js so there is one source for them.
//
// Contacts were checked on 29 Nov 2026 against each department's own website (`source`).
// Only addresses published there are used. Departments that publish no complaint email
// (TNPDCL, Greater Chennai Corporation) get their official helpline and online complaint
// portal instead, and `email` is null. Offices with no channel of their own fall back to the
// state-wide Mudhalvarin Mugavari (CM Helpline), which takes grievances for every department.
// Check again before a real pilot: departments change these.

const CHECKED_ON = '2026-11-29';
const LOCAL_CHECKED_ON = '2026-11-30'; // local body emails (server/localbodies.csv)

/** Mudhalvarin Mugavari Department (CM Helpline): grievances for any department. */
const CM_HELPLINE = {
  name: 'Mudhalvarin Mugavari (CM Helpline)',
  nameTa: 'முதல்வரின் முகவரி',
  phone: '1100',
  email: 'cmcell@tn.gov.in',
  portalUrl: 'https://cmhelpline.tnega.org/portal/en/home',
  source: 'https://cmhelpline.tnega.org/portal/en/home',
};

const OFFICES = {
  water: {
    nameTa: 'சென்னை குடிநீர் வழங்கல் மற்றும் கழிவுநீரகற்று வாரியம்',
    officerTitleTa: 'பகுதிப் பொறியாளர் / செயற்பொறியாளர்',
    name: 'Chennai Metro Water Supply & Sewerage Board (CMWSSB)',
    shortName: 'Metro Water Board',
    officerTitle: 'The Area Engineer / Executive Engineer',
    // The Board's page says email complaints go to the head office, addressed to the MD / GR&FO.
    email: 'cmwssb@tn.gov.in',
    phone: '044-4567 4567 (24x7) · toll-free 1916',
    portalUrl: 'https://cmwssb.tn.gov.in',
    source: 'https://cmwssb.tn.gov.in/node/106',
    coverage: 'Chennai city only. Elsewhere, water supply is the local body or TWAD Board.',
  },
  drainage: {
    nameTa: 'உள்ளாட்சி — வடிகால் மற்றும் கழிவுநீர்ப் பிரிவு',
    officerTitleTa: 'உதவிப் பொறியாளர் (வடிகால்)',
    name: 'Local Body — Drainage and Sewerage',
    shortName: 'Local Body (Drainage)',
    officerTitle: 'The Assistant Engineer (Drainage)',
    email: null,
    phone: null,
    portalUrl: null,
    source: null,
  },
  streetlight: {
    nameTa: 'தமிழ்நாடு மின் பகிர்மானக் கழகம் (TNPDCL)',
    officerTitleTa: 'உதவி செயற்பொறியாளர் (இயக்கம் மற்றும் பராமரிப்பு)',
    name: 'Tamil Nadu Power Distribution Corporation (TNPDCL, formerly TANGEDCO)',
    shortName: 'TNPDCL (EB)',
    officerTitle: 'The Assistant Executive Engineer (O&M)',
    email: null, // TNPDCL publishes no complaint email; complaints go to Minnagam or the online portal
    phone: 'Minnagam 94987 94987',
    portalUrl: 'https://ccms.tangedco.org/tangedco-public/',
    source: 'https://www.tnpdcl.org/en/tnpdcl/',
    coverage: 'Power supply. In city corporations, street lights are maintained by the corporation.',
  },
  garbage: {
    nameTa: 'உள்ளாட்சி — திடக்கழிவு மேலாண்மைத் துறை',
    officerTitleTa: 'மண்டல சுகாதார அலுவலர் / துப்புரவு ஆய்வாளர்',
    name: 'Solid Waste Management Department — Local Body',
    shortName: 'Solid Waste Management',
    officerTitle: 'The Zonal Health Officer / Conservancy Inspector',
    email: null, // Greater Chennai Corporation publishes no complaint email
    phone: '1913 (Greater Chennai Corporation)',
    portalUrl: 'https://gccservices.chennaicorporation.gov.in/pgr',
    source: 'https://chennaicorporation.gov.in/gcc/',
    coverage: 'Helpline and portal are for Greater Chennai Corporation. Elsewhere, the local body.',
  },
  roads: {
    nameTa: 'பெருநகர சென்னை மாநகராட்சி — சாலைகள் துறை',
    officerTitleTa: 'மண்டல செயற்பொறியாளர் (சாலைகள்)',
    name: 'Greater Chennai Corporation — Bus Route & Interior Roads Department',
    shortName: 'Roads Department',
    officerTitle: 'The Zonal Executive Engineer (Roads)',
    email: null, // Greater Chennai Corporation publishes no complaint email
    phone: '1913',
    portalUrl: 'https://gccservices.chennaicorporation.gov.in/pgr',
    source: 'https://chennaicorporation.gov.in/gcc/complaints/',
    coverage: 'Greater Chennai Corporation. Elsewhere, the local body or Highways Department.',
  },
  pension: {
    nameTa: 'வருவாய்த் துறை — சமூகப் பாதுகாப்புத் திட்டம்',
    officerTitleTa: 'வட்டாட்சியர் (சமூகப் பாதுகாப்புத் திட்டம்)',
    name: 'Revenue Department — Social Security Scheme',
    shortName: 'Social Security Scheme',
    officerTitle: 'The Tahsildar (Social Security Scheme)',
    email: null,
    phone: null,
    portalUrl: null,
    source: null,
  },
  other: {
    nameTa: 'உள்ளாட்சி — பொதுக் குறைதீர்ப்பு',
    officerTitleTa: 'ஆணையர் / செயல் அலுவலர்',
    name: 'Local Body — General Grievances',
    shortName: 'Local Body',
    officerTitle: 'The Commissioner / Executive Officer',
    email: null,
    phone: null,
    portalUrl: null,
    source: null,
  },
  certificate: {
    nameTa: 'வருவாய்த் துறை மற்றும் தமிழ்நாடு இ-சேவை',
    officerTitleTa: 'வட்டாட்சியர் / மண்டல துணை வட்டாட்சியர்',
    name: 'Revenue Department & Tamil Nadu e-Sevai (TNeGA)',
    shortName: 'Revenue / e-Sevai',
    officerTitle: 'The Tahsildar / Zonal Deputy Tahsildar',
    // Applications are made at an e-Sevai centre or on the citizen portal, not by email.
    // tnesevaihelpdesk@tn.gov.in is the portal helpdesk (for portal problems), shown as help only.
    email: null,
    helpdeskEmail: 'tnesevaihelpdesk@tn.gov.in',
    phone: 'e-Sevai helpdesk 1800 425 6000 (toll-free)',
    portalUrl: 'https://tnesevai.tn.gov.in/citizen',
    source: 'https://tnesevai.tn.gov.in/Default.aspx',
  },
  certificate_birth: {
    nameTa: 'உள்ளாட்சி — பிறப்பு இறப்பு பதிவாளர்',
    officerTitleTa: 'பிறப்பு இறப்பு பதிவாளர்',
    name: 'Local Body — Registrar of Births and Deaths',
    shortName: 'Births & Deaths Registrar',
    officerTitle: 'The Registrar of Births and Deaths',
    email: null,
    phone: null,
    portalUrl: null,
    source: null,
  },
};

const localbodies = require('./localbodies');

// Complaints a local body handles itself. Outside Chennai these go to the ticket's own local body.
const LOCAL_CATEGORIES = ['water', 'drainage', 'streetlight', 'garbage', 'roads', 'other'];
const TOPIC = {
  water: { en: 'Water supply', ta: 'குடிநீர்' },
  drainage: { en: 'Drainage', ta: 'வடிகால்' },
  streetlight: { en: 'Street lights', ta: 'தெரு விளக்கு' },
  garbage: { en: 'Solid waste', ta: 'குப்பை' },
  roads: { en: 'Roads', ta: 'சாலைகள்' },
  other: { en: 'General grievances', ta: 'பொதுக் குறைதீர்ப்பு' },
};
const POWER_NOTE = 'For a power cut or a fault in the supply line, call TNPDCL Minnagam 94987 94987.';
const KIND_LABEL = {
  corporation: { en: 'City Municipal Corporation', ta: 'மாநகராட்சி', officer: 'The Commissioner', officerTa: 'ஆணையர்' },
  municipality: { en: 'Municipality', ta: 'நகராட்சி', officer: 'The Commissioner', officerTa: 'ஆணையர்' },
  town_panchayat: { en: 'Town Panchayat', ta: 'பேரூராட்சி', officer: 'The Executive Officer', officerTa: 'செயல் அலுவலர்' },
  village_panchayat: { en: 'Village Panchayat', ta: 'ஊராட்சி', officer: 'The Block Development Officer', officerTa: 'வட்டார வளர்ச்சி அலுவலர்' },
};

/**
 * The ticket's own local body, from the place it was filed for (`place`: kind, ta, en, district, block).
 * Greater Chennai keeps its city departments (Metro Water, GCC). Null when the place isn't known.
 */
function localOffice(category, place) {
  if (!place || !place.kind || !KIND_LABEL[place.kind] || !LOCAL_CATEGORIES.includes(category)) return null;
  if (place.en === 'Chennai') return null;
  const L = KIND_LABEL[place.kind];
  const topic = TOPIC[category];
  const contact = localbodies.find(place.kind, place.en, place.district);
  const region = contact && contact.region ? localbodies.regional(contact.region) : null;
  const isVillage = place.kind === 'village_panchayat';
  const block = place.block ? `${place.block} Block` : 'the Block';
  const name = isVillage
    ? `${place.en} Village Panchayat (${block}, ${place.district || 'district not known'})`
    : `${place.en} ${L.en}${place.district ? `, ${place.district} district` : ''}`;
  return {
    nameTa: `${place.ta || place.en} ${L.ta}${isVillage && place.block ? ` (${place.block} வட்டாரம்)` : ''}`,
    officerTitleTa: L.officerTa,
    name,
    shortName: `${place.en} ${L.en}`,
    officerTitle: isVillage ? `The Block Development Officer, ${block}` : `${L.officer}, ${place.en} ${L.en}`,
    topic,
    email: contact ? contact.email : null,
    phone: null,
    portalUrl: null,
    source: contact ? contact.source : null,
    localBody: { kind: place.kind, name: place.en, nameTa: place.ta, district: place.district || null, block: place.block || null },
    escalateTo: region ? { name: `Regional Director of Municipal Administration, ${region.name_en}`, email: region.email, source: region.source } : null,
    coverage: [
      isVillage ? 'Village panchayats publish no email; the complaint goes to the Block Development Office.' : null,
      category === 'streetlight' ? POWER_NOTE : null,
      !contact && !isVillage ? 'No official email found for this local body; use the CM Helpline or deliver it in person.' : null,
    ].filter(Boolean).join(' ') || null,
  };
}

/**
 * Office for a ticket (birth certificates go to the local body's registrar). `verified` is true
 * when the office's channels were checked on its official website; `fallback` is the CM Helpline,
 * used when the office publishes no email of its own (complaints only).
 */
function officeFor(category, certificateType, place = null) {
  const office = localOffice(category, place)
    || (category === 'certificate' && certificateType === 'birth' ? OFFICES.certificate_birth : OFFICES[category] || OFFICES.other);
  return {
    ...office,
    verified: Boolean(office.source),
    checkedOn: office.source ? (office.localBody ? LOCAL_CHECKED_ON : CHECKED_ON) : null,
    fallback: category === 'certificate' || office.email ? null : CM_HELPLINE,
  };
}

module.exports = { OFFICES, CM_HELPLINE, CHECKED_ON, LOCAL_CATEGORIES, officeFor, localOffice };
