'use strict';
// Where a petition is addressed: officer, office, email and portal for each category.
// Deadlines (SLA days) stay in catalog.js so there is one source for them.
//
// NOT VERIFIED: these emails and portal links came from the feature spec and have not been
// checked against the departments' own websites. The petition page says so. Confirm each
// one (and fill in the nulls) before a real pilot. A null email disables the email button.

const CONTACTS_VERIFIED = false;

const OFFICES = {
  water: {
    nameTa: 'சென்னை குடிநீர் வழங்கல் மற்றும் கழிவுநீரகற்று வாரியம்',
    officerTitleTa: 'பகுதிப் பொறியாளர் / செயற்பொறியாளர்',
    name: 'Chennai Metro Water Supply & Sewerage Board (CMWSSB)',
    shortName: 'Metro Water Board',
    officerTitle: 'The Area Engineer / Executive Engineer',
    email: 'complaints@cmwssb.tn.gov.in',
    portalUrl: 'https://cmwssb.tn.gov.in',
  },
  drainage: {
    nameTa: 'உள்ளாட்சி — வடிகால் மற்றும் கழிவுநீர்ப் பிரிவு',
    officerTitleTa: 'உதவிப் பொறியாளர் (வடிகால்)',
    name: 'Local Body — Drainage and Sewerage',
    shortName: 'Local Body (Drainage)',
    officerTitle: 'The Assistant Engineer (Drainage)',
    email: null,
    portalUrl: null,
  },
  streetlight: {
    nameTa: 'தமிழ்நாடு மின் பகிர்மானக் கழகம் (TNPDCL)',
    officerTitleTa: 'உதவி செயற்பொறியாளர் (இயக்கம் மற்றும் பராமரிப்பு)',
    name: 'Tamil Nadu Power Distribution Corporation (TNPDCL, formerly TANGEDCO)',
    shortName: 'TNPDCL (EB)',
    officerTitle: 'The Assistant Executive Engineer (O&M)',
    email: 'consumer@tangedco.org',
    portalUrl: 'https://www.tangedco.gov.in',
  },
  garbage: {
    nameTa: 'உள்ளாட்சி — திடக்கழிவு மேலாண்மைத் துறை',
    officerTitleTa: 'மண்டல சுகாதார அலுவலர் / துப்புரவு ஆய்வாளர்',
    name: 'Solid Waste Management Department — Local Body',
    shortName: 'Solid Waste Management',
    officerTitle: 'The Zonal Health Officer / Conservancy Inspector',
    email: 'swmcomplaints@chennaicorporation.gov.in',
    portalUrl: 'https://erp.chennaicorporation.gov.in',
  },
  roads: {
    nameTa: 'பெருநகர சென்னை மாநகராட்சி — சாலைகள் துறை',
    officerTitleTa: 'மண்டல செயற்பொறியாளர் (சாலைகள்)',
    name: 'Greater Chennai Corporation — Bus Route & Interior Roads Department',
    shortName: 'Roads Department',
    officerTitle: 'The Zonal Executive Engineer (Roads)',
    email: 'gccroads@chennaicorporation.gov.in',
    portalUrl: 'https://erp.chennaicorporation.gov.in',
  },
  pension: {
    nameTa: 'வருவாய்த் துறை — சமூகப் பாதுகாப்புத் திட்டம்',
    officerTitleTa: 'வட்டாட்சியர் (சமூகப் பாதுகாப்புத் திட்டம்)',
    name: 'Revenue Department — Social Security Scheme',
    shortName: 'Social Security Scheme',
    officerTitle: 'The Tahsildar (Social Security Scheme)',
    email: null,
    portalUrl: null,
  },
  other: {
    nameTa: 'உள்ளாட்சி — பொதுக் குறைதீர்ப்பு',
    officerTitleTa: 'ஆணையர் / செயல் அலுவலர்',
    name: 'Local Body — General Grievances',
    shortName: 'Local Body',
    officerTitle: 'The Commissioner / Executive Officer',
    email: null,
    portalUrl: null,
  },
  certificate: {
    nameTa: 'வருவாய்த் துறை மற்றும் தமிழ்நாடு இ-சேவை',
    officerTitleTa: 'வட்டாட்சியர் / மண்டல துணை வட்டாட்சியர்',
    name: 'Revenue Department & Tamil Nadu e-Sevai (TNeGA)',
    shortName: 'Revenue / e-Sevai',
    officerTitle: 'The Tahsildar / Zonal Deputy Tahsildar',
    email: 'esevaihelpdesk@tn.gov.in',
    portalUrl: 'https://www.tnesevai.tn.gov.in',
  },
  certificate_birth: {
    nameTa: 'உள்ளாட்சி — பிறப்பு இறப்பு பதிவாளர்',
    officerTitleTa: 'பிறப்பு இறப்பு பதிவாளர்',
    name: 'Local Body — Registrar of Births and Deaths',
    shortName: 'Births & Deaths Registrar',
    officerTitle: 'The Registrar of Births and Deaths',
    email: null,
    portalUrl: null,
  },
};

/** Office for a ticket (birth certificates go to the local body's registrar). */
function officeFor(category, certificateType) {
  if (category === 'certificate' && certificateType === 'birth') return { ...OFFICES.certificate_birth, verified: CONTACTS_VERIFIED };
  return { ...(OFFICES[category] || OFFICES.other), verified: CONTACTS_VERIFIED };
}

module.exports = { OFFICES, officeFor, CONTACTS_VERIFIED };
