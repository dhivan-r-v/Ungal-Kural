'use strict';
// Basic ID check for certificate applications: does the text read from an ID card (OCR in the
// citizen's browser) contain the name and address they spoke? Names are compared by sound
// (extract.key), so a name spoken in Tamil script (முருகன்) matches an English card (MURUGAN).
// This is a helper for the officer, not real KYC: the officer still checks the original.
const { key } = require('./extract');

// Words that appear in almost any address and prove nothing.
const GENERIC = new Set(['ward', 'வார்டு', 'street', 'road', 'near', 'behind', 'opposite', 'the', 'theru', 'தெரு',
  'salai', 'சாலை', 'nagar', 'நகர்', 'pakkathula', 'பக்கத்துல', 'pakkathil', 'பக்கத்தில்', 'pinnadi', 'பின்னாடி',
  'ethire', 'எதிரே', 'arugil', 'அருகில்', 'panchayat', 'பஞ்சாயத்து', 'village', 'gramam', 'கிராமம்'].map(key));

const words = (s) => key(s || '').split(' ').filter((w) => w.length >= 3 && !/^\d+$/.test(w));
// English spellings of Tamil names drop or change vowels (பாளையம் = "palaiyam" or "palayam"),
// so longer words also match on their consonants alone.
const consonants = (w) => w.replace(/[aeiou]/g, '');
const same = (a, b) => a === b
  || (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a)))
  || (consonants(a).length >= 4 && consonants(a) === consonants(b));

/** Mask an Aadhaar (keep last 4) or voter ID (keep first 3 and last 4) found in the text. */
function maskedId(text) {
  // Groups separated by a space or hyphen only: a newline would join a date of birth to the number.
  const aadhaar = text.match(/(?<![\d/])\d{4}[ -]?\d{4}[ -]?\d{4}(?![\d/])/);
  if (aadhaar) return `XXXX-XXXX-${aadhaar[0].replace(/\D/g, '').slice(-4)}`;
  const voter = text.match(/\b[A-Z]{3}\d{7}\b/i);
  if (voter) return `${voter[0].slice(0, 3).toUpperCase()}XXX${voter[0].slice(-4)}`;
  return null;
}

/**
 * Compare OCR text with what was spoken.
 * Returns { kycStatus: 'matched' | 'partial' | 'not_matched', nameMatch, addressMatch (null when
 * there is no address to compare), matchedAddressWords, idRef (masked or null) }.
 */
function verifyIdAgainstSpoken(ocrText, spoken) {
  const text = String(ocrText || '').slice(0, 8000);
  const ocr = words(text);
  const has = (w) => ocr.some((o) => same(o, w));

  const nameWords = words(spoken.applicantName);
  const nameMatch = nameWords.length > 0 && nameWords.some(has);

  const addrWords = [...new Set(words(`${spoken.landmark || ''} ${spoken.panchayat || ''}`).filter((w) => !GENERIC.has(w)))];
  const matchedAddressWords = addrWords.filter(has);
  const addressMatch = addrWords.length ? matchedAddressWords.length > 0 : null;

  const kycStatus = nameMatch && addressMatch !== false ? (addressMatch ? 'matched' : 'partial')
    : nameMatch || addressMatch ? 'partial' : 'not_matched';
  return { kycStatus, nameMatch, addressMatch, matchedAddressWords, idRef: maskedId(text) };
}

module.exports = { verifyIdAgainstSpoken, maskedId };
