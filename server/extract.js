'use strict';
// Rule-based Tamil / Tanglish / English extractor. No API key needed.
//
// Idea: reduce Tamil script and romanised Tanglish to the same rough sound-based
// spelling ("key"), then match one word list. பின்னாடி and "pinnaadi" both become
// "pinati"; தண்ணி and "thanni" both become "tani". Words are matched by their start,
// so Tamil endings (தண்ணியே, kovilukku) still match, but never in the middle of a word.

// ---------------------------------------------------------------- normalisation

const CONS = {
  'க': 'k', 'ங': 'n', 'ச': 's', 'ஞ': 'n', 'ட': 't', 'ண': 'n', 'த': 't', 'ந': 'n', 'ப': 'p', 'ம': 'm',
  'ய': 'y', 'ர': 'r', 'ல': 'l', 'வ': 'v', 'ழ': 'l', 'ள': 'l', 'ற': 'r', 'ன': 'n',
  'ஜ': 's', 'ஷ': 's', 'ஸ': 's', 'ஹ': 'h',
};
const VOW = {
  'அ': 'a', 'ஆ': 'a', 'இ': 'i', 'ஈ': 'i', 'உ': 'u', 'ஊ': 'u', 'எ': 'e', 'ஏ': 'e', 'ஐ': 'ai',
  'ஒ': 'o', 'ஓ': 'o', 'ஔ': 'au', 'ஃ': '', // ஃப = f in loanwords (ஃபைல் = file)
};
const SIGN = {
  'ா': 'a', 'ி': 'i', 'ீ': 'i', 'ு': 'u', 'ூ': 'u', 'ெ': 'e', 'ே': 'e', 'ை': 'ai', 'ொ': 'o', 'ோ': 'o', 'ௌ': 'au',
};
const VIRAMA = '்';

function taToLatin(s) {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    const n = s[i + 1];
    if (CONS[c] !== undefined) {
      if (SIGN[n] !== undefined) { out += CONS[c] + SIGN[n]; i++; }
      else if (n === VIRAMA) { out += CONS[c]; i++; }
      else out += `${CONS[c]}a`;
    } else if (VOW[c] !== undefined) out += VOW[c];
    else if (SIGN[c] !== undefined) out += SIGN[c];
    else if (c !== VIRAMA) out += c;
  }
  return out;
}

/** Sound-based key shared by Tamil script, Tanglish and English. */
function key(s) {
  return taToLatin(String(s).normalize('NFC').toLowerCase())
    .replace(/[௦-௯]/g, (d) => String(d.charCodeAt(0) - 0x0be6))
    .replace(/zh/g, 'l')
    .replace(/th|dh/g, 't')
    .replace(/sch/g, 'sk')
    .replace(/sh|ch/g, 's')
    .replace(/ph/g, 'p')
    .replace(/j/g, 's')
    .replace(/[cq]/g, 'k')
    .replace(/x/g, 'ks')
    .replace(/z/g, 's')
    .replace(/d/g, 't')
    .replace(/g/g, 'k')
    .replace(/b/g, 'p')
    .replace(/f/g, 'p')
    .replace(/w/g, 'v')
    .replace(/aa/g, 'a')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/([a-z])\1+/g, '$1')
    .replace(/(\d)([a-z])/g, '$1 $2')
    .replace(/([a-z])(\d)/g, '$1 $2')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Split a transcript into keyed tokens, remembering which original word each token
 * came from, so landmarks and place names can be shown in the user's own words.
 */
function tokenize(text) {
  const words = tamilDigits(String(text)).split(/\s+/).filter(Boolean);
  const toks = [];
  const wordOf = [];
  words.forEach((w, wi) => {
    for (const t of key(w).split(' ').filter(Boolean)) { toks.push(t); wordOf.push(wi); }
  });
  return { words, toks: numberize(toks), wordOf };
}

// ---------------------------------------------------------------- word lists
// Written in natural spellings; keyed once at load. A leading "=" means whole-word only.

const stems = (list) => [...new Set(list.map((w) => {
  const exact = w.startsWith('=');
  const k = key(exact ? w.slice(1) : w);
  return k ? (exact ? `=${k}` : k) : null;
}).filter(Boolean))];

const group = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, stems(v)]));

const CATEGORY = group({
  water: ['thanni', 'tanni', 'thanneer', 'தண்ணீர்', 'தண்ணி', 'kudineer', 'kudi thanni', 'குடிநீர்', 'water',
    '=tap', 'pipe', 'paipu', 'பைப்', 'குழாய்', 'kuzhai', 'kuzhaai', 'metro water', 'water tank', 'lorry water'],
  drainage: ['drainage', 'drain', 'டிரைனேஜ்', 'sakkadai', 'saakkadai', 'சாக்கடை', 'sewage', 'sewer', 'கழிவுநீர்',
    'kazhivuneer', 'kazhivu neer', 'manhole', 'மேன்ஹோல்', 'கால்வாய்', 'kaalvaai', 'gutter'],
  streetlight: ['street light', 'streetlight', 'theru vilakku', 'தெருவிளக்கு', 'தெரு விளக்கு', 'vilakku', 'விளக்கு',
    'light', 'லைட்', 'current', 'கரண்ட்', 'minsaaram', 'மின்சாரம்', 'power cut', '=power', '=eb', 'transformer',
    'டிரான்ஸ்பார்மர்', '=wire', 'வயர்'],
  garbage: ['kuppai', 'குப்பை', 'garbage', 'waste', 'trash', 'dustbin', '=bin', 'நாற்றம்', 'naatram', 'stink'],
  roads: ['road', 'ரோடு', '=rodu', 'salai', 'சாலை', 'pothole', 'pallam', 'பள்ளம்', 'kuzhi', 'குழி', '=tar', 'தார் ரோடு'],
  pension: ['pension', 'பென்ஷன்', 'penshan', 'oyvoothiyam', 'ஓய்வூதியம்', 'udhavi thogai', 'உதவித்தொகை', '=oap',
    'muthiyor', 'முதியோர்', 'vidhavai'],
});
const OTHER = stems(['vera', 'வேற', 'வேறு', 'other', 'matra', 'மற்ற', 'something else']);

// Order matters on ties: mosque before school (pallivasal vs palli).
const ANCHOR = group({
  temple: ['kovil', 'koil', 'கோவில்', 'கோயில்', 'temple'],
  church: ['church', 'சர்ச்', 'maatha kovil'],
  mosque: ['masjid', 'மசூதி', 'mosque', 'pallivasal', 'பள்ளிவாசல்'],
  school: ['school', 'ஸ்கூல்', 'palli', 'பள்ளி', 'pallikoodam', 'college', 'காலேஜ்'],
  hospital: ['hospital', 'ஹாஸ்பிட்டல்', 'aaspathri', 'ஆஸ்பத்திரி', 'maruthuvamanai', 'மருத்துவமனை', 'clinic', '=phc'],
  'bus stand': ['bus stand', 'bus stop', 'பஸ் ஸ்டாண்ட்', 'பஸ் ஸ்டாப்', 'perundhu nilaiyam', 'பேருந்து நிலையம்'],
  'ration shop': ['ration kadai', 'ration shop', 'ரேஷன் கடை', 'ரேஷன்', 'ration'],
  market: ['market', 'மார்க்கெட்', 'santhai', 'சந்தை'],
  'water tank': ['water tank', 'tank', 'டேங்க்', 'thotti', 'தொட்டி'],
  well: ['kinaru', 'கிணறு', '=well'],
  pond: ['kulam', 'குளம்', '=eri', '=ஏரி'], // whole word only: "eriyala" means "not burning"
  'panchayat office': ['panchayat office', 'பஞ்சாயத்து அலுவலகம்'],
  'petrol bunk': ['petrol bunk', 'பெட்ரோல் பங்க்'],
  park: ['=park', 'பூங்கா', 'poonga'],
  statue: ['statue', 'silai', 'சிலை'],
  bridge: ['bridge'],
  shop: ['kadai', 'கடை', 'shop'],
});
const RELATION = group({
  behind: ['pinnaadi', 'pinnadi', 'பின்னாடி', 'pinnal', 'பின்னால்', 'pinpuram', 'பின்புறம்', 'behind', 'back side'],
  'in front of': ['munnaadi', 'munnadi', 'முன்னாடி', 'munnal', 'முன்னால்', 'front', 'munpuram'],
  near: ['pakkathula', 'pakkathil', 'பக்கத்துல', 'பக்கத்தில்', '=pakkam', 'பக்கம்', 'kitta', 'கிட்ட', 'arugil',
    'அருகில்', 'arugae', 'அருகே', 'near', 'beside', 'next to', 'close to'],
  opposite: ['ethire', 'எதிரே', 'ethiril', 'எதிரில்', 'ethir', 'எதிர்', 'opposite'],
});

const WARD = stems(['ward', 'vaard', 'வார்டு', 'வார்ட்']);
const WARD_CONNECT = stems(['=number', '=no', '=num', '=nambar', '=en', 'எண்', 'நம்பர்']);
const ORDINAL = stems(['=th', '=st', '=nd', '=rd', '=vathu', '=avathu', '=aam', '=am']);
const PANCHAYAT = stems(['panchayat', 'panchayathu', 'பஞ்சாயத்து']);

const UNIT = { 1: stems(['naal', 'நாள்', 'naala', 'day', 'days', 'dinam', 'தினம்']),
  7: stems(['vaaram', 'வாரம்', 'week', 'weeks']),
  30: stems(['maasam', 'மாசம்', 'maadham', 'மாதம்', 'month', 'months']) };

const URGENT = stems(['kuzhandhai', 'kulanthai', 'குழந்தை', 'child', 'children', 'kids', 'accident', 'விபத்து', 'vibathu',
  'shock', 'ஷாக்', 'danger', 'ஆபத்து', 'aabathu', 'emergency', 'அவசரம்', 'avasaram', 'urgent', 'veetukulla',
  'வீட்டுக்குள்', 'inside the house', 'into the house', 'vellam', 'வெள்ளம்', 'flood', 'fire', '=thee', 'தீ']);
const WIRE = stems(['wire', 'வயர்', 'kambi', 'கம்பி']);
const FALLEN = stems(['vizhundhu', 'vizhunthu', 'விழுந்து', 'fallen', '=fell', 'kedakku', 'கிடக்கு']);

const STATUS = stems(['enna aachu', 'ennachu', 'enna achu', 'என்ன ஆச்சு', 'என்னாச்சு', 'என்ன ஆனது', 'status',
  'ஸ்டேட்டஸ்', 'what happened', 'complaint status', 'ticket status', 'track my', 'pugar nilai', 'புகார் நிலை',
  'update enna']);

// Confirming at the read-back. Includes Tanglish, and English as Chrome writes it in Tamil script (எஸ், ஃபைல்).
const YES = stems([
  'aama', 'aamaa', 'aamam', '=aam', 'ஆமா', 'ஆமாம்', 'ஆம்', 'ஆமாங்க', '=a', '=ah', '=aa', '=ஆ',
  'seri', 'sari', 'சரி', 'சரிங்க', '=ok', 'okay', 'ஓகே', 'ஓக்கே',
  'yes', 'yeah', '=ya', '=es', 'எஸ்', 'யெஸ்', 'correct', 'கரெக்ட்', 'sure', 'ஷ்யூர்', 'right', 'ரைட்', 'done',
  'file', 'ஃபைல்', 'பைல்', 'pannu', 'பண்ணு', 'pannidu', 'பண்ணிடு', 'pannunga', 'பண்ணுங்க', 'pannalam', 'பண்ணலாம்',
  'podu', 'போடு', 'podunga', 'போடுங்க', 'pottudu', 'போட்டுடு', 'seyyunga', 'செய்யுங்க', 'pathivu', 'பதிவு',
  'register', 'ரெஜிஸ்டர்', 'submit', 'சப்மிட்', 'confirm', 'கன்பார்ம்', 'anuppu', 'அனுப்பு', 'அனுப்புங்க', '=haan',
]);
const NO = stems([
  'illai', 'illa', 'இல்லை', 'இல்ல', '=no', 'நோ', 'nope', 'vendaam', 'vendam', 'வேண்டாம்', 'venaam', 'வேணாம்', 'வேண்டா', 'வேணா',
  'wrong', 'ராங்', 'thappu', 'தப்பு', 'thappa', 'தப்பா', 'sariyilla', 'சரியில்லை', 'சரியில்ல',
  'maathu', 'மாத்து', 'maathi', 'மாத்தி', 'மாற்று', 'மாற்றி', 'change', 'சேஞ்ச்', 'cancel', 'கேன்சல்',
  'pannaadheenga', 'பண்ணாதீங்க', 'pannaadha', 'பண்ணாத', 'podaadheenga', 'போடாதீங்க', '=nahi', 'not correct',
]);
// "No problem, file it" is a yes even though it contains "no" / "illa".
const YES_PHRASE = stems(['no problem', 'problem illa', 'பிரச்சனை இல்லை', 'பிரச்சனை இல்ல', 'தப்பு இல்ல', 'thappu illa']);

const CHANGE = group({
  ward: ['ward', 'வார்டு', 'panchayat', 'பஞ்சாயத்து', 'area', 'idam', 'இடம்', '=oor', 'ஊர்', 'village', 'location'],
  landmark: ['landmark', 'adaiyalam', 'அடையாளம்'],
  phone: ['phone', 'போன்', 'mobile', 'மொபைல்', 'number', 'nambar', 'நம்பர்', '=en', 'எண்'],
  category: ['problem', 'pirachanai', 'பிரச்சனை', 'பிரச்னை', 'category', 'vagai', 'வகை', 'type'],
});
const CANCEL = stems(['cancel', 'vendaam', 'வேண்டாம்', 'venam', 'வேணாம்', 'stop', 'vidunga', 'விடுங்க', '=no']);

const TANGLISH = stems(['thanni', 'varala', 'illa', 'kovil', 'pinnaadi', 'engal', 'enga', 'theru', 'vaaram', 'naala',
  'romba', 'irukku', 'pannunga', 'sollunga', 'aama', 'seri', 'pakkathula', 'kitta', 'vilakku', 'kuppai', 'sakkadai']);

// Number words → digits (whole tokens only, so "phone" never becomes "ph 1").
const NUMBER_WORDS = {
  // Includes colloquial forms and English digits as Chrome writes them in Tamil script.
  0: ['zero', 'poojyam', 'poojiyam', 'பூஜ்ஜியம்', 'பூஜ்யம்', 'saibar', 'சைபர்', 'ஜீரோ', 'ஸீரோ', 'சீரோ'],
  1: ['one', 'onnu', 'ondru', 'oru', 'ஒன்னு', 'ஒண்ணு', 'ஒன்று', 'ஒரு', 'ஒன்', 'வன்'],
  2: ['two', 'rendu', 'irandu', 'ரெண்டு', 'இரண்டு', 'டூ', 'டு'],
  3: ['three', 'moonu', 'moondru', 'மூணு', 'மூன்று', 'த்ரீ', 'திரீ'],
  4: ['four', 'naalu', 'naangu', 'நாலு', 'நான்கு', 'ஃபோர்', 'போர்'],
  5: ['five', 'anju', 'aindhu', 'அஞ்சு', 'ஐந்து', 'அஞ்சி', 'ஃபைவ்', 'பைவ்'],
  6: ['six', 'aaru', 'ஆறு', 'சிக்ஸ்'],
  7: ['seven', 'ezhu', 'ஏழு', 'ஏலு', 'செவன்'],
  8: ['eight', 'ettu', 'எட்டு', 'எய்ட்', 'எயிட்'],
  9: ['nine', 'onbathu', 'ombathu', 'ombodhu', 'ஒன்பது', 'ஒம்பது', 'ஒம்போது', 'நைன்'],
  10: ['ten', 'pathu', 'பத்து'],
  11: ['eleven', 'pathinonnu', 'பதினொன்று', 'பதினொன்னு'],
  12: ['twelve', 'pannendu', 'pannirendu', 'பன்னிரண்டு', 'பன்னெண்டு'],
  13: ['thirteen', 'pathimoonu', 'பதிமூணு', 'பதிமூன்று'],
  14: ['fourteen', 'pathinaalu', 'பதினாலு', 'பதினான்கு'],
  15: ['fifteen', 'pathinanju', 'பதினஞ்சு', 'பதினைந்து'],
  16: ['sixteen', 'pathinaaru', 'பதினாறு'],
  17: ['seventeen', 'pathinezhu', 'பதினேழு'],
  18: ['eighteen', 'pathinettu', 'பதினெட்டு'],
  19: ['nineteen', 'patthonbathu', 'பத்தொன்பது'],
};
// Tens, including the joining forms used before a unit ("தொண்ணூத்தி எட்டு" = 98).
const TENS_WORDS = {
  20: ['twenty', 'irupathu', 'இருபது', 'இருபத்தி', 'இருபத்து'],
  30: ['thirty', 'muppathu', 'முப்பது', 'முப்பத்தி', 'முப்பத்து'],
  40: ['forty', 'naappathu', 'நாற்பது', 'நாப்பது', 'நாற்பத்தி', 'நாப்பத்தி'],
  50: ['fifty', 'aimbathu', 'ஐம்பது', 'அம்பது', 'ஐம்பத்தி', 'அம்பத்தி'],
  60: ['sixty', 'arubathu', 'அறுபது', 'அறுபத்தி'],
  70: ['seventy', 'ezhubathu', 'எழுபது', 'எழுபத்தி'],
  80: ['eighty', 'enbathu', 'எண்பது', 'எம்பது', 'எண்பத்தி'],
  90: ['ninety', 'thonnooru', 'தொண்ணூறு', 'தொண்ணூத்தி', 'தொண்ணூற்று'],
};
const REPEAT_WORDS = { 2: ['double', 'டபுள்', 'டபிள்'], 3: ['triple', 'ட்ரிபிள்', 'டிரிபிள்'] };

const NUM = new Map();
const TENS = new Map();
const REPEAT = new Map();
for (const [n, words] of Object.entries(NUMBER_WORDS)) for (const w of words) NUM.set(key(w), n);
for (const [n, words] of Object.entries(TENS_WORDS)) for (const w of words) TENS.set(key(w), Number(n));
for (const [n, words] of Object.entries(REPEAT_WORDS)) for (const w of words) REPEAT.set(key(w), Number(n));

/** Number words → digit tokens: "ninety eight" → 98, "double nine" → 99. */
function numberize(toks) {
  const out = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (TENS.has(t)) {
      const unit = NUM.get(toks[i + 1]);
      if (unit && unit.length === 1 && unit !== '0') { out.push(String(TENS.get(t) + Number(unit))); i++; }
      else out.push(String(TENS.get(t)));
      continue;
    }
    if (REPEAT.has(t)) {
      const next = NUM.get(toks[i + 1]) ?? toks[i + 1];
      if (/^\d$/.test(next || '')) { out.push(next.repeat(REPEAT.get(t))); i++; continue; }
    }
    out.push(NUM.get(t) ?? t);
  }
  return out;
}

// Tamil numerals ௦–௯ → 0–9 (U+0BE6–U+0BEF).
const tamilDigits = (s) => s.replace(/[௦-௯]/g, (c) => String(c.charCodeAt(0) - 0x0be6));

// ---------------------------------------------------------------- matching helpers

const isDigits = (t) => /^\d+$/.test(t || '');

function matchWord(tok, stem) {
  if (!tok) return false;
  if (stem.startsWith('=')) return tok === stem.slice(1);
  return stem.length >= 3 ? tok.startsWith(stem) : tok === stem;
}

/** Index of the first place `stem` (one or more words) matches, or -1. */
function findStem(toks, stem) {
  const exact = stem.startsWith('=');
  const parts = (exact ? stem.slice(1) : stem).split(' ');
  for (let i = 0; i + parts.length <= toks.length; i++) {
    if (parts.every((p, j) => matchWord(toks[i + j], exact ? `=${p}` : p))) return i;
  }
  return -1;
}

/** Earliest match of any stem: { i, n } or null. */
function findAny(toks, list) {
  let best = null;
  for (const stem of list) {
    const i = findStem(toks, stem);
    if (i >= 0 && (!best || i < best.i)) best = { i, n: stem.replace(/^=/, '').split(' ').length };
  }
  return best;
}

const hasAny = (toks, list) => findAny(toks, list) !== null;

function score(toks, list) {
  let s = 0;
  for (const stem of list) if (findStem(toks, stem) >= 0) s += stem.includes(' ') ? 2 : 1;
  return s;
}

// \p{M} keeps Tamil vowel signs and the virama, which are combining marks.
const cleanWord = (w) => w.replace(/^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, '');
const wordsText = (t, from, to) => t.words.slice(from, to + 1).map(cleanWord).filter(Boolean).join(' ');

// ---------------------------------------------------------------- field extractors

function categoryScores(t) {
  return Object.fromEntries(Object.entries(CATEGORY).map(([cat, list]) => [cat, score(t.toks, list)]));
}

function extractWard(t) {
  const { toks } = t;
  for (let i = 0; i < toks.length; i++) {
    if (WARD.some((s) => matchWord(toks[i], s))) {
      let j = i + 1;
      if (WARD_CONNECT.some((s) => matchWord(toks[j], s))) j++;
      if (isDigits(toks[j])) return String(Number(toks[j]));
    }
    if (isDigits(toks[i])) {
      let j = i + 1;
      if (ORDINAL.some((s) => matchWord(toks[j], s))) j++;
      if (WARD.some((s) => matchWord(toks[j], s))) return String(Number(toks[i]));
    }
  }
  return null;
}

function extractPanchayat(t) {
  for (let i = 0; i < t.toks.length; i++) {
    if (PANCHAYAT.some((s) => matchWord(t.toks[i], s))) {
      const wi = t.wordOf[i];
      const prev = wi > 0 ? cleanWord(t.words[wi - 1]) : '';
      if (prev && !/^\d+$/.test(prev)) return prev;
    }
  }
  return null;
}

function extractLandmark(t) {
  let anchor = null;
  for (const [name, list] of Object.entries(ANCHOR)) {
    const m = findAny(t.toks, list);
    if (m && (!anchor || m.i < anchor.i)) anchor = { ...m, name };
  }
  if (!anchor) return null;
  let rel = null;
  for (const [name, list] of Object.entries(RELATION)) {
    const m = findAny(t.toks, list);
    if (m && m.i >= anchor.i - 3 && m.i <= anchor.i + anchor.n + 1 && (!rel || Math.abs(m.i - anchor.i) < Math.abs(rel.i - anchor.i))) {
      rel = { ...m, name };
    }
  }
  const start = rel ? Math.min(rel.i, anchor.i) : anchor.i;
  const end = rel ? Math.max(rel.i + rel.n - 1, anchor.i + anchor.n - 1) : anchor.i + anchor.n - 1;
  return {
    text: wordsText(t, t.wordOf[start], t.wordOf[end]),
    en: `${rel ? rel.name : 'near'} the ${anchor.name}`,
  };
}

function extractDuration(t) {
  const { toks } = t;
  for (let i = 0; i < toks.length - 1; i++) {
    if (!isDigits(toks[i])) continue;
    for (const [days, list] of Object.entries(UNIT)) {
      if (list.some((s) => matchWord(toks[i + 1], s))) return Number(toks[i]) * Number(days);
    }
  }
  return null;
}

function validPhone(digits) {
  let d = digits;
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

/** Phone from runs of consecutive digit tokens ("98765 43210", "onbathu ettu …"). */
function extractPhoneFrom(t) {
  const runs = [];
  let cur = [];
  for (const tok of t.toks) {
    if (isDigits(tok)) cur.push(tok);
    else if (cur.length) { runs.push(cur); cur = []; }
  }
  if (cur.length) runs.push(cur);
  for (const run of runs) {
    for (let a = 0; a < run.length; a++) {
      for (let b = run.length; b > a; b--) {
        const p = validPhone(run.slice(a, b).join(''));
        if (p) return p;
      }
    }
  }
  return null;
}

function isUrgent(t) {
  return hasAny(t.toks, URGENT) || (hasAny(t.toks, WIRE) && hasAny(t.toks, FALLEN));
}

function language(text, t) {
  if (/[஀-௿]/.test(text)) return 'ta';
  return hasAny(t.toks, TANGLISH) ? 'tanglish' : 'en';
}

// ---------------------------------------------------------------- public API

const toAlts = (alts) => (Array.isArray(alts) ? alts : [alts]).filter((a) => typeof a === 'string' && a.trim());

/** Extract every field from up to three recognition alternatives (first non-empty value wins). */
function extractFields(alternatives) {
  const alts = toAlts(alternatives);
  const parsed = alts.map(tokenize);
  const first = (fn) => { for (const t of parsed) { const v = fn(t); if (v != null) return v; } return null; };

  const totals = {};
  for (const t of parsed) {
    for (const [cat, s] of Object.entries(categoryScores(t))) totals[cat] = (totals[cat] || 0) + s;
  }
  const ranked = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  const category = ranked.length && ranked[0][1] > 0 && (ranked.length < 2 || ranked[0][1] > ranked[1][1])
    ? ranked[0][0] : null;

  const landmark = first(extractLandmark);
  return {
    category,
    ward: first(extractWard),
    panchayat: first(extractPanchayat),
    landmark: landmark ? landmark.text : null,
    landmarkEn: landmark ? landmark.en : null,
    durationDays: first(extractDuration),
    urgency: parsed.some(isUrgent) ? 'high' : 'normal',
    phone: first(extractPhoneFrom),
    description: alts[0] ? alts[0].trim() : '',
    language: alts[0] ? language(alts[0], parsed[0]) : 'ta',
  };
}

function extractPhone(alternatives) {
  for (const a of toAlts(alternatives)) {
    const p = extractPhoneFrom(tokenize(a));
    if (p) return p;
  }
  return null;
}

/** Fields still needed before the complaint can be confirmed, in asking order. */
function getMissing(d) {
  const missing = [];
  if (!d.category) missing.push('category');
  if (!d.ward && !d.panchayat) missing.push('ward');
  if (!d.landmark) missing.push('landmark');
  if (!d.phone) missing.push('phone');
  return missing;
}

function isStatusIntent(alternatives) {
  return toAlts(alternatives).some((a) => hasAny(tokenize(a).toks, STATUS));
}

/** "YES" | "NO" | "UNKNOWN". "No" words win within an alternative; earlier alternatives win. */
function detectYesNo(alternatives) {
  for (const a of toAlts(alternatives)) {
    const { toks } = tokenize(a);
    if (hasAny(toks, YES_PHRASE)) return 'YES';
    if (hasAny(toks, NO)) return 'NO';
    if (hasAny(toks, YES)) return 'YES';
  }
  return 'UNKNOWN';
}

/** After a "no" at confirmation: which field to change, or cancel. */
function detectChange(alternatives) {
  for (const a of toAlts(alternatives)) {
    const { toks } = tokenize(a);
    for (const [field, list] of Object.entries(CHANGE)) if (hasAny(toks, list)) return { field, cancel: false };
    if (hasAny(toks, CANCEL)) return { field: null, cancel: true };
  }
  return { field: null, cancel: false };
}

const EMPTY_DRAFT = {
  category: null, ward: null, panchayat: null, landmark: null, landmarkEn: null, durationDays: null,
  urgency: 'normal', phone: null, phonePartial: '', description: '', language: null,
};

/**
 * While asking for the phone: every digit in the utterance counts (filler words between
 * groups are ignored), and digits carry over between turns, so a number said in two
 * halves ("98765" … "43210") still adds up. Sets d.phone when valid; returns the leftover.
 */
function phoneTurn(alts, d, found) {
  if (found) return { partial: '', note: null };
  const heardList = alts.map((a) => tokenize(a).toks.filter(isDigits).join('')).filter(Boolean);
  const before = d.phonePartial || '';
  if (!heardList.length) return { partial: before, note: null };
  // A complete number said on its own always wins; otherwise add to what we already have.
  for (const heard of heardList) {
    const p = validPhone(heard) || validPhone(trimPhone(before + heard));
    if (p) { d.phone = p; return { partial: '', note: null }; }
  }
  const combined = trimPhone(before + heardList[0]);
  if (!combined) return { partial: '', note: null }; // only zeros so far
  if (combined.length < 10 && /^[6-9]/.test(combined)) {
    return { partial: combined, note: null };
  }
  // Too many digits, or it cannot start a mobile number: say what we heard and start the number over.
  return { partial: '', note: { problem: combined.length >= 10 ? 'too_long' : 'bad_start', heard: combined } };
}

/** Drop what cannot begin a 10-digit mobile number: leading zeros, and a +91 once the number is longer than 10. */
function trimPhone(digits) {
  let d = digits.replace(/^0+/, '');
  if (d.length > 10 && d.startsWith('91')) d = d.slice(2).replace(/^0+/, '');
  return d;
}

/**
 * One conversation turn: merge what was just said into the draft.
 * `expecting` is the field the app just asked for (null for the opening complaint).
 */
function parseTurn({ alternatives, draft = {}, expecting = null, ai = null }) {
  const alts = toAlts(alternatives);
  const fresh = extractFields(alts);
  // AI mode: fields the model found (already validated by the caller) replace the rule results.
  if (ai) for (const [f, v] of Object.entries(ai)) if (v != null) fresh[f] = v;
  const d = { ...EMPTY_DRAFT, ...draft };
  const said = alts[0] ? alts[0].trim() : '';

  for (const f of ['category', 'ward', 'panchayat', 'landmark', 'landmarkEn', 'durationDays', 'phone']) {
    if (fresh[f] != null && (d[f] == null || f === expecting || (expecting === 'landmark' && f === 'landmarkEn'))) d[f] = fresh[f];
  }
  if (fresh.urgency === 'high') d.urgency = 'high';
  if (!d.language) d.language = fresh.language;

  if (expecting === 'category' && !fresh.category && alts.some((a) => hasAny(tokenize(a).toks, OTHER))) d.category = 'other';
  if (expecting === 'ward' && !fresh.ward && !fresh.panchayat && said) {
    const bare = tokenize(said).toks.find(isDigits);
    if (bare) d.ward = String(Number(bare));
    else d.panchayat = said.slice(0, 60);
  }
  let phoneNote = null;
  if (expecting === 'phone') ({ partial: d.phonePartial, note: phoneNote } = phoneTurn(alts, d, fresh.phone));
  if (expecting === 'landmark' && !fresh.landmark && said) {
    d.landmark = said.slice(0, 120);
    d.landmarkEn = null;
  }
  if (!expecting && said) d.description = (d.description ? `${d.description}. ${said}` : said).slice(0, 1000);

  return { draft: d, missing: getMissing(d), phoneNote };
}

module.exports = {
  key, taToLatin, tokenize, extractFields, extractPhone, getMissing, isStatusIntent, detectYesNo, detectChange,
  parseTurn, validPhone,
};
