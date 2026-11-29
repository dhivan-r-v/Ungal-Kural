'use strict';
// Names for applications: spelled-out letters and an English spelling of Tamil-script names.
//
// Tamil speech recognition writes English letters in Tamil script: "R A J" arrives as
// "ஆர் ஏ ஜே", and the initial in "P. Rajesh" as "பி ராஜேஷ்". Some letters sound alike in
// Tamil (பி = P or B, டி = T or D); the more common initial is used and the citizen checks the spelling.

const LETTER_WORDS = {
  A: ['ஏ'], B: ['பீ'], C: ['சி', 'சீ', 'ஸி', 'ஸீ'], D: ['டீ'], E: ['ஈ'], F: ['எஃப்', 'எப்'], G: ['ஜி', 'ஜீ'],
  H: ['ஹெச்', 'எச்', 'ஹேச்'], I: ['ஐ'], J: ['ஜே'], K: ['கே'], L: ['எல்'], M: ['எம்'], N: ['என்'],
  O: ['ஓ'], P: ['பி'], Q: ['க்யூ'], R: ['ஆர்'], S: ['எஸ்'], T: ['டி'], U: ['யூ', 'யு'], V: ['வி', 'வீ'],
  W: ['டபிள்யூ', 'டபுள்யூ', 'டபிள்யு'], X: ['எக்ஸ்'], Y: ['ஒய்', 'வை'], Z: ['இசட்', 'ஜெட்', 'செட்', 'செட்'],
};
const LETTER = new Map();
for (const [l, words] of Object.entries(LETTER_WORDS)) for (const w of words) LETTER.set(w, l);

/** "ஆர்" → "R", "r" / "R." → "R", anything else → null. */
function letterOf(word) {
  const w = String(word).replace(/\.$/, '');
  if (/^[A-Za-z]$/.test(w)) return w.toUpperCase();
  return LETTER.get(w.normalize('NFC')) || null;
}

const CONS = {
  'க': 'k', 'ங': 'n', 'ச': 's', 'ஞ': 'n', 'ட': 't', 'ண': 'n', 'த': 'th', 'ந': 'n', 'ப': 'p', 'ம': 'm',
  'ய': 'y', 'ர': 'r', 'ல': 'l', 'வ': 'v', 'ழ': 'zh', 'ள': 'l', 'ற': 'r', 'ன': 'n',
  'ஜ': 'j', 'ஷ': 'sh', 'ஸ': 's', 'ஹ': 'h',
};
const VOWEL = { 'அ': 'a', 'ஆ': 'a', 'இ': 'i', 'ஈ': 'ee', 'உ': 'u', 'ஊ': 'oo', 'எ': 'e', 'ஏ': 'e', 'ஐ': 'ai', 'ஒ': 'o', 'ஓ': 'o', 'ஔ': 'au' };
const SIGN = { 'ா': 'a', 'ி': 'i', 'ீ': 'ee', 'ு': 'u', 'ூ': 'oo', 'ெ': 'e', 'ே': 'e', 'ை': 'ai', 'ொ': 'o', 'ோ': 'o', 'ௌ': 'au' };
const VIRAMA = '்';

/**
 * English spelling of one Tamil-script word, the way names are usually written:
 * முருகன் → Murugan, லக்ஷ்மி → Lakshmi, மஞ்சு → Manju, முத்து → Muthu, அம்பிகா → Ambika.
 */
function romaniseWord(word) {
  // Split into syllables: consonant (+ sign | virama | inherent a) or independent vowel.
  const syl = [];
  const s = word.normalize('NFC');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (CONS[c] !== undefined) {
      const n = s[i + 1];
      if (n === VIRAMA) { syl.push({ c, v: '' }); i++; } else if (SIGN[n] !== undefined) { syl.push({ c, v: SIGN[n] }); i++; } else syl.push({ c, v: 'a' });
    } else if (VOWEL[c] !== undefined) syl.push({ c: null, v: VOWEL[c] });
    else if (/[A-Za-z0-9]/.test(c)) syl.push({ c: null, v: c, raw: true });
  }
  let out = '';
  syl.forEach((x, i) => {
    const prev = syl[i - 1];
    const next = syl[i + 1];
    const afterVowel = prev && prev.v !== '';
    let cons = x.c ? CONS[x.c] : '';
    if (x.c && next && next.c === x.c && x.v === '' && ['ச', 'த'].includes(x.c)) cons = ''; // முத்து → Muthu, பிச்சை → Pichai
    else if (x.c === 'க') cons = x.v === '' ? 'k' : prev && (prev.c === 'ங' || prev.c === 'ன' || prev.c === 'ண' || prev.c === 'ம') && prev.v === '' ? 'g' : afterVowel ? 'g' : 'k';
    else if (x.c === 'ச') cons = prev && prev.c === 'ஞ' && prev.v === '' ? 'j' : prev && prev.c === 'ச' ? 'ch' : 's';
    else if (x.c === 'ட') cons = (afterVowel || (prev && prev.c === 'ண' && prev.v === '')) ? 'd' : 't';
    else if (x.c === 'ப') cons = prev && prev.c === 'ம' && prev.v === '' ? 'b' : 'p';
    else if (x.c === 'ற' && prev && prev.c === 'ற' && prev.v === '') cons = 'r';
    else if (x.c === 'ற' && next && next.c === 'ற' && x.v === '') cons = 't';
    out += cons + x.v;
  });
  return out ? out[0].toUpperCase() + out.slice(1) : '';
}

/** English spelling of a name: Latin words title-cased, Tamil words romanised, single letters as initials. */
function englishName(name) {
  if (!name) return null;
  return String(name).split(/\s+/).filter(Boolean).map((w) => {
    if (/^[A-Z]\.?$/i.test(w)) return `${w[0].toUpperCase()}.`;
    if (/[஀-௿]/.test(w)) return romaniseWord(w);
    return w[0].toUpperCase() + w.slice(1).toLowerCase();
  }).join(' ');
}

/**
 * Turn picked name words into a name. Letters only → one spelled word ("ஆர் ஏ ஜே" → "Raj");
 * letters next to a name → initials ("பி ராஜேஷ்" → "P. ராஜேஷ்").
 */
function joinName(words) {
  const letters = words.map(letterOf);
  if (words.length >= 2 && letters.every(Boolean)) {
    const w = letters.join('');
    return w[0] + w.slice(1).toLowerCase();
  }
  return words.map((w, i) => (letters[i] && words.length > 1 ? `${letters[i]}.` : w)).join(' ');
}

/** English spelling of free text such as an address: Tamil words romanised, digits and commas kept. */
function englishText(text) {
  if (!text || !/[஀-௿]/.test(text)) return text || null;
  return String(text).replace(/[஀-௿]+/g, (w) => romaniseWord(w));
}

module.exports = { letterOf, romaniseWord, englishName, englishText, joinName };
