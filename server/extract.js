'use strict';
// Rule-based Tamil / Tanglish / English extractor. No API key needed.
//
// Idea: reduce Tamil script and romanised Tanglish to the same rough sound-based
// spelling ("key"), then match one word list. பின்னாடி and "pinnaadi" both become
// "pinati"; தண்ணி and "thanni" both become "tani". Words are matched by their start,
// so Tamil endings (தண்ணியே, kovilukku) still match, but never in the middle of a word.

const { letterOf, joinName } = require('./translit');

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
const PANCHAYAT = stems(['panchayat', 'panchayathu', 'பஞ்சாயத்து', 'ஊராட்சி', 'ooratchi', 'பேரூராட்சி', 'perooratchi',
  'நகராட்சி', 'nagaratchi', 'மாநகராட்சி', 'maanagaratchi', 'municipality', 'corporation']);
// Words that end a place name when reading backwards from "panchayat" ("இது உண்ணாமல கட பஞ்சாயத்து").
const PLACE_STOP = stems(['=itu', '=idhu', 'இது', '=atu', '=adhu', 'அது', '=enga', '=engal', 'எங்க', 'எங்கள்', '=our', '=this',
  '=it', '=is', '=the', '=in', '=from', '=naan', 'நான்', '=en', 'என்', '=oor', 'ஊர்', '=town', '=village', '=my', '=name',
  'ward', 'வார்டு', 'irukku', 'இருக்கு', 'irukken', 'இருக்கேன்']);

// Spoken corrections: "உண்ணாமலை கடை, அது ஒரு வார்த்தை", "no, it is one word", "தப்பு, ...".
const ONE_WORD = stems(['ஒரு வார்த்தை', 'ஒரே வார்த்தை', '1 vaarthai', '1 word', 'வார்த்தை', 'vaarthai', 'oru vaarthai', 'ore vaarthai', 'one word', 'single word', 'சேர்த்து',
  'serthu', 'sernthu', 'சேர்ந்து']);
const CORRECTION = stems(['thappu', 'தப்பு', 'தவறு', 'thavaru', 'wrong', 'mistake', 'திருத்து', 'thiruthu', 'திருத்தம்',
  'maathu', 'மாத்து', 'மாற்று', 'correction', 'illa adhu', 'இல்ல அது', 'இல்லை அது', 'not that']);
const CORRECTABLE = ['panchayat', 'landmark', 'applicantName'];
const places = require('./places');

/** Phrases of 1-3 words that could be a place name, skipping fillers, "panchayat" and numbers. */
function placePhrases(alts) {
  const out = [];
  for (const a of alts) {
    const t = tokenize(a);
    const named = extractPanchayat(t);
    if (named) out.push(named);
    const words = t.words.map(cleanWord).filter((w) => {
      const k = key(w).split(' ')[0] || '';
      return w && !/^\d+$/.test(w) && !PLACE_STOP.some((st) => matchWord(k, st)) && !PANCHAYAT.some((st) => matchWord(k, st))
        && !ONE_WORD.some((st) => matchWord(k, st)) && !CORRECTION.some((st) => matchWord(k, st));
    });
    for (let i = 0; i < words.length; i++) for (let n = 1; n <= 3 && i + n <= words.length; n++) out.push(words.slice(i, i + n).join(' '));
  }
  return out;
}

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
  'register', 'ரெஜிஸ்டர்', 'ரிஜிஸ்டர்', 'ரெஜிஸ்டர்', 'ரிஜிஸ்ட்டர்', 'apply', 'அப்ளை', 'submit', 'சப்மிட்', 'confirm', 'கன்பார்ம்', 'anuppu', 'அனுப்பு', 'அனுப்புங்க', '=haan',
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
  applicantName: ['=name', '=peyar', 'பெயர்', '=per', 'பேரு'],
  address: ['address', 'அட்ரஸ்', 'mugavari', 'முகவரி'],
  certificateType: ['certificate', 'சான்றிதழ்', 'saanridhal'],
  ward: ['ward', 'வார்டு', 'panchayat', 'பஞ்சாயத்து', 'area', 'idam', 'இடம்', '=oor', 'ஊர்', 'village', 'location'],
  landmark: ['landmark', 'adaiyalam', 'அடையாளம்'],
  phone: ['phone', 'போன்', 'mobile', 'மொபைல்', 'number', 'nambar', 'நம்பர்', '=en', 'எண்'],
  category: ['problem', 'pirachanai', 'பிரச்சனை', 'பிரச்னை', 'category', 'vagai', 'வகை', 'type'],
});
// Certificate applications. Abbreviations (SC, BC…) only pick the type once the citizen has
// asked for a certificate: on their own, "1st", "st" and "sc" turn up in ordinary complaints.
const CERT_TYPE = group({
  // English words as Tamil speech recognition writes them (கம்யூனிட்டி, நேட்டிவிட்டி…) are listed too:
  // they sound different from the English spelling once reduced to a key.
  community: ['community', 'caste', 'jaathi', 'jathi', 'saathi', 'சாதி', 'ஜாதி', 'சமூக', 'samooga',
    'கம்யூனிட்டி', 'கம்யூனிடி', 'கம்மியூனிட்டி', 'kamyuniti', '=கேஸ்ட்'],
  nativity: ['nativity', 'native', 'residence', 'domicile', 'iruppidam', 'iruppida', 'இருப்பிட',
    'நேட்டிவிட்டி', 'நேடிவிட்டி', 'நேட்டிவ்', 'ரெசிடென்ஸ்'],
  income: ['income', 'varumanam', 'varumaana', 'வருமான', 'இன்கம்', 'இன்கம்ம்'],
  birth: ['birth', 'pirappu', 'பிறப்பு', 'பிறந்த', 'piranda', '=பர்த்'],
  first_graduate: ['first graduate', 'ஃபர்ஸ்ட் கிராஜுவேட்', 'பர்ஸ்ட் கிராஜுவேட்', 'ஃபஸ்ட் கிராஜுவேட்', 'பஸ்ட் கிராஜுவேட்',
    'முதல் பட்டதாரி', 'mudhal pattathari', 'muthal pattathari', 'graduate', 'கிராஜுவேட்', 'பட்டதாரி'],
  legal_heir: ['legal heir', 'லீகல் ஹேர்', 'லீகல் ஹெயர்', 'லீகல் ஏர்', 'heirship', 'வாரிசு', 'vaarisu', 'varisu'],
});
// User test (30 Nov): "ஓபிசி செர்டிபிகேட்" was not understood. Abbreviations as Tamil speech
// recognition writes them are listed too. OBC (central government) is its own certificate.
const CERT_ABBR = {
  obc: stems(['=obc', '=ஓபிசி', '=ஓபிசீ', '=ஒபிசி', 'ஓ பி சி', '=o b c', 'other backward', 'இதர பிற்படுத்த']),
  community: stems(['=bc', '=mbc', '=sc', '=st', '=dnc', '=பிசி', '=எம்பிசி', '=எஸ்சி', '=எஸ்டி', '=டிஎன்சி',
    'பி சி', 'எம் பி சி', 'எஸ் சி', 'எஸ் டி', 'பிற்படுத்த', 'தாழ்த்த', 'பழங்குடி']),
};
// "I forgot / I don't know" (the ticket number).
const FORGOT = stems(['theriyadhu', 'theriyathu', 'theriyaadhu', 'தெரியாது', 'தெரியல', 'தெரியலை', 'maranthu', 'marandhu',
  'மறந்து', 'மறந்துட்ட', 'மறந்துவிட்ட', 'forgot', 'forget', 'gnabagam illa', 'ஞாபகம் இல்ல', 'ஞாபகம் இல்லை',
  'நினைவு இல்ல', 'நினைவில்லை', 'dont know', "don't know", 'no idea', 'lost', 'தொலைந்து', 'தொலைச்சிட்ட']);
const CERT_WORD = stems(['certificate', 'certi', 'சர்டிபிகேட்', 'சர்டிஃபிகேட்', 'சர்ட்டிபிகேட்', 'செர்டிபிகேட்',
  'சர்டிஃபிகெட்', 'சான்றிதழ்', 'saanridhal', 'sanridhal',
  'சான்று', 'vinnappam', 'விண்ணப்ப']);

// "en peyar Murugan", "என் பெயர் முருகன்", "my name is Murugan".
const NAME_MARK = stems(['=peyar', '=peyaru', '=per', '=peru', '=name', 'பெயர்', 'பேரு', '=பேர்']);
const NAME_FILLER = stems(['=en', '=ennoda', '=enoda', 'என்', 'என்னோட', 'என்னுடைய', '=my', '=is', '=naan', 'நான்',
  '=it', '=its', '=sir', '=madam', '=enga', '=ivar', '=avar', '=amma', '=appa', '=ok', '=okay', 'sari', 'சரி']);
const NAME_STOP = stems(['ward', 'வார்டு', 'certificate', 'சான்றிதழ்', 'number', 'நம்பர்', '=phone', 'mobile',
  'vendum', 'venum', 'வேண்டும்', 'வேணும்', 'apply', '=for', '=and', 'matrum', 'மற்றும்', 'panchayat', 'பஞ்சாயத்து']);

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

/**
 * Panchayat name: up to 3 words before "panchayat", so a name the recogniser split in two
 * ("உண்ணாமல கட பஞ்சாயத்து") is kept whole instead of keeping only the last piece.
 */
function extractPanchayat(t) {
  for (let i = 0; i < t.toks.length; i++) {
    if (!PANCHAYAT.some((s) => matchWord(t.toks[i], s))) continue;
    const name = [];
    for (let wi = t.wordOf[i] - 1; wi >= 0 && name.length < 3; wi--) {
      const w = cleanWord(t.words[wi]);
      const k = key(w).split(' ')[0] || '';
      if (!w || /^\d+$/.test(w) || PLACE_STOP.some((st) => matchWord(k, st))) break;
      name.unshift(w);
    }
    if (name.length) return name.join(' ');
  }
  return null;
}

/** Consonants of the sound key, no spaces: உண்ணாமல கட, உண்ணாமலை கடை and Unnamalaikadai all give "nmlkt". */
const skeleton = (text) => key(text).replace(/[aeiou\s]/g, '');

/**
 * Join words the recogniser split, with the Tamil doubling a compound takes:
 * உண்ணாமலை + கடை → உண்ணாமலைக்கடை.
 */
function joinWords(words) {
  return words.reduce((acc, w) => {
    if (/[A-Za-z]$/.test(acc) && /^[A-Za-z]/.test(w)) return acc + w.toLowerCase(); // Unnamalai Kadai → Unnamalaikadai
    const double = /[ைி]$/.test(acc) && /^[கசதப]/.test(w) ? `${w[0]}்` : '';
    return acc + double + w;
  });
}

/**
 * A correction of something said earlier, given while the app is asking for something else.
 * Returns { field, value } or null. Two kinds:
 *  - "one word": join the words of a place or name ("உண்ணாமலை கடை அது ஒரு வார்த்தை" → உண்ணாமலைக்கடை);
 *  - "wrong / தப்பு": replace a value with words that sound like it.
 * Only fields that already have a value can be corrected, and the new words must sound like the old value.
 */
function detectCorrection(alternatives, draft = {}) {
  for (const a of toAlts(alternatives)) {
    const { toks } = tokenize(a);
    const oneWord = hasAny(toks, ONE_WORD);
    if (!oneWord && !hasAny(toks, CORRECTION)) continue;
    const markers = [...ONE_WORD, ...CORRECTION, ...PLACE_STOP, ...NAME_FILLER, ...NAME_MARK,
      ...stems(['vanthu', 'வந்து', 'vandhuttu', 'வந்துட்டு', 'oru', 'ஒரு', 'ore', 'ஒரே', 'vaarthai', 'வார்த்தை', 'word', 'sollu', 'சொல்லு', 'illa', 'இல்ல', 'இல்லை', '=no'])];
    const words = tamilDigits(a).split(/\s+/).map(cleanWord).filter(Boolean)
      .filter((w) => !markers.some((st) => matchWord(key(w).split(' ')[0] || '', st)) && !PANCHAYAT.some((st) => matchWord(key(w).split(' ')[0] || '', st)));
    let best = null;
    for (const field of CORRECTABLE) {
      const old = draft[field];
      if (!old) continue;
      const oldSk = skeleton(old);
      if (oldSk.length < 2) continue;
      for (let i = 0; i < words.length; i++) {
        for (let n = 1; n <= 3 && i + n <= words.length; n++) {
          const run = words.slice(i, i + n);
          const sk = skeleton(run.join(' '));
          const exact = sk === oldSk;
          const grows = sk.length > oldSk.length && sk.endsWith(oldSk) && oldSk.length >= 2; // "கட" heard for "உண்ணாமலைக்கடை"
          if (!exact && !grows) continue;
          const score = (exact ? 100 : 50) + run.length;
          if (!best || score > best.score) best = { field, run, score };
        }
      }
    }
    if (!best && draft.panchayat) {
      // "தப்பு, அருமனை": a known place that sounds different from what was written.
      const place = places.matchPlace(placePhrases([a]));
      if (place) return { field: 'panchayat', value: place.ta, place }; // same as before: a confirmation, still not an answer
    }
    if (!best && oneWord) {
      // "அது ஒரு வார்த்தை" on its own: join the one earlier answer that has several words.
      const spaced = CORRECTABLE.filter((f) => draft[f] && /\s/.test(draft[f]));
      if (spaced.length === 1) best = { field: spaced[0], run: draft[spaced[0]].split(/\s+/) };
    }
    if (!best) continue;
    const value = (oneWord && best.field !== 'applicantName' ? joinWords(best.run) : best.run.join(' ')).slice(0, 120);
    if (value) return { field: best.field, value }; // unchanged value: the citizen confirmed what was already written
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

/** The 4 digits of a spoken ticket number ("UKL ஒன்று இரண்டு பூஜ்ஜியம் ஒன்று", "twelve zero one"), or null. */
function extractTicketDigits(alternatives) {
  for (const a of toAlts(alternatives)) {
    const digits = tokenize(a).toks.filter(isDigits).join('');
    if (digits.length === 4) return digits;
  }
  for (const a of toAlts(alternatives)) {
    const digits = tokenize(a).toks.filter(isDigits).join('');
    if (digits.length > 4 && digits.length < 8) return digits.slice(-4);
  }
  return null;
}

/** Fields still needed before the complaint (or certificate application) can be confirmed, in asking order. */
function getMissing(d) {
  const missing = [];
  if (d.recordType === 'certificate') {
    if (!d.certificateType) missing.push('certificateType');
    if (!d.applicantName) missing.push('applicantName');
    if (!d.landmark) missing.push('address'); // the applicant's address (stored in the landmark column)
    if (!d.phone) missing.push('phone');
    return missing;
  }
  if (!d.category) missing.push('category');
  if (!d.ward && !d.panchayat) missing.push('ward');
  if (d.districtOptions && d.districtOptions.length && !d.district) missing.push('district');
  if (!d.landmark) missing.push('landmark');
  if (!d.phone) missing.push('phone');
  return missing;
}

/** "I forgot / I don't know": the citizen doesn't have the ticket number. */
function isForgot(alternatives) {
  return toAlts(alternatives).some((a) => hasAny(tokenize(a).toks, FORGOT));
}

/**
 * The certificate the citizen named in their own words, for one not on the list:
 * the words before "certificate" ("solvency certificate" → "solvency"). Null if none.
 */
function otherCertificateName(alternatives) {
  for (const a of toAlts(alternatives)) {
    const words = String(a).replace(/[.,!?]/g, ' ').split(/\s+/).filter(Boolean);
    const at = words.findIndex((w) => CERT_WORD.some((st) => matchWord(key(w).split(' ')[0] || '', st)));
    if (at > 0) {
      const name = words.slice(Math.max(0, at - 3), at).join(' ').trim();
      if (name && /[\p{L}]/u.test(name)) return name.slice(0, 60);
    }
  }
  return null;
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

/** True when the citizen asks for a certificate rather than reporting a problem. */
function isCertificateIntent(alternatives) {
  return toAlts(alternatives).some((a) => {
    const { toks } = tokenize(a);
    return hasAny(toks, CERT_WORD) || Object.values(CERT_TYPE).some((list) => hasAny(toks, list));
  });
}

/** "community" | "nativity" | "income" | "birth" | null. Abbreviations count only inside a certificate request. */
function extractCertificateType(alternatives, inCertificate = false) {
  for (const a of toAlts(alternatives)) {
    const { toks } = tokenize(a);
    for (const [type, list] of Object.entries(CERT_TYPE)) if (hasAny(toks, list)) return type;
    if (inCertificate || hasAny(toks, CERT_WORD)) {
      for (const [type, list] of Object.entries(CERT_ABBR)) if (hasAny(toks, list)) return type;
    }
  }
  return null;
}

/**
 * Applicant's name, in the citizen's own words: the words after "peyar / பெயர் / name".
 * When `whole` is set (the app just asked for the name), a bare answer counts too.
 * Spelled letters become a word or initials: "ஆர் ஏ ஜே" → "Raj", "பி ராஜேஷ்" → "P. ராஜேஷ்".
 */
function extractName(alternatives, whole = false) {
  for (const a of toAlts(alternatives)) {
    const words = tamilDigits(String(a)).split(/\s+/).map(cleanWord).filter(Boolean);
    const tok = (w) => key(w).split(' ')[0] || '';
    const isMark = (w) => NAME_MARK.some((st) => matchWord(tok(w), st));
    const isFiller = (w) => NAME_FILLER.some((st) => matchWord(tok(w), st));
    const isStop = (w) => isDigits(tok(w)) || NAME_STOP.some((st) => matchWord(tok(w), st))
      || Object.values(CERT_TYPE).some((l) => l.some((st) => matchWord(tok(w), st)));
    let from = words.findIndex(isMark);
    if (from < 0 && !whole) continue;
    from = from < 0 ? 0 : from + 1;
    const picked = [];
    let nameWords = 0;
    for (let i = from; i < words.length && picked.length < 16; i++) {
      const w = words[i];
      const letter = letterOf(w);
      // A letter counts once the name has started, or when another letter or a name follows it.
      if (letter && (picked.length || letterOf(words[i + 1] || '') || (words[i + 1] && !isStop(words[i + 1]) && !isFiller(words[i + 1])))) {
        picked.push(w);
        continue;
      }
      if (isStop(w) || isMark(w) || isFiller(w)) { if (picked.length) break; continue; }
      if (nameWords >= 3) break;
      picked.push(w);
      nameWords++;
    }
    const name = picked.length ? joinName(picked).slice(0, 60) : '';
    if (name && /[\p{L}]/u.test(name)) return name;
  }
  return null;
}

const EMPTY_DRAFT = {
  recordType: 'complaint', certificateType: null, certificateName: null, applicantName: null,
  category: null, ward: null, panchayat: null, landmark: null, landmarkEn: null, durationDays: null,
  urgency: 'normal', phone: null, phonePartial: '', description: '', language: null, district: null, districtOptions: null,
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

/** The district of a matched place, or the districts to choose from when its name is in several. */
function applyPlace(d, place) {
  d.district = place && place.district ? place.district : null;
  d.districtOptions = place && !place.district && place.districts ? place.districts.slice(0, 8) : null;
}

/**
 * One conversation turn: merge what was just said into the draft.
 * `expecting` is the field the app just asked for (null for the opening complaint).
 */
function parseTurn({ alternatives, draft = {}, expecting = null, ai = null, typed = false }) {
  const alts = toAlts(alternatives);
  // A correction of an earlier answer: apply it and ask the same question again.
  if (expecting) {
    const correction = detectCorrection(alts, { ...EMPTY_DRAFT, ...draft });
    if (correction) {
      const d = { ...EMPTY_DRAFT, ...draft, [correction.field]: correction.value };
      if (correction.field === 'landmark') d.landmarkEn = null;
      if (correction.field === 'panchayat') applyPlace(d, correction.place || null);
      return { draft: d, missing: getMissing(d), phoneNote: null, correction };
    }
  }
  const fresh = extractFields(alts);
  // AI mode: fields the model found (already validated by the caller) replace the rule results.
  if (ai) for (const [f, v] of Object.entries(ai)) if (v != null) fresh[f] = v;
  const d = { ...EMPTY_DRAFT, ...draft };
  const said = alts[0] ? alts[0].trim() : '';
  const isCert = d.recordType === 'certificate';
  if (isCert) {
    fresh.category = null; // "water" in a name or address must not turn an application into a complaint
    // A certificate needs a full address, not a landmark picked from a stray word ("கடை").
    fresh.landmark = null;
    fresh.landmarkEn = null;
    if (expecting === 'address' && said) {
      d.landmark = said.slice(0, 120);
      d.landmarkEn = null;
    }
    const type = extractCertificateType(alts, true);
    if (type && (!d.certificateType || expecting === 'certificateType')) { d.certificateType = type; d.certificateName = null; }
    // Asked "which certificate?" and told one that is not on the list: keep it in their words.
    if (!type && expecting === 'certificateType') {
      const other = otherCertificateName(alts);
      if (other) { d.certificateType = 'other'; d.certificateName = other; }
    }
    const name = extractName(alts, expecting === 'applicantName');
    if (name && (!d.applicantName || expecting === 'applicantName')) d.applicantName = name;
  }

  for (const f of ['category', 'ward', 'panchayat', 'landmark', 'landmarkEn', 'durationDays', 'phone']) {
    if (fresh[f] != null && (d[f] == null || f === expecting || (expecting === 'landmark' && f === 'landmarkEn'))) d[f] = fresh[f];
  }
  if (fresh.urgency === 'high') d.urgency = 'high';
  if (!d.language) d.language = fresh.language;
  // AI mode sees the details so far, so a value it returns may correct an earlier answer.
  if (ai) for (const [f, v] of Object.entries(ai)) if (v != null && f !== 'urgency' && f in d) d[f] = v;

  if (expecting === 'category' && !fresh.category && alts.some((a) => hasAny(tokenize(a).toks, OTHER))) d.category = 'other';
  if (expecting === 'ward' && !fresh.ward && !fresh.panchayat && said) {
    const bare = tokenize(said).toks.find(isDigits);
    if (bare) d.ward = String(Number(bare));
    else d.panchayat = said.slice(0, 60);
  }
  // A new place name: snap it to the known place it sounds like ("அரண்மனை" heard for "அருமனை").
  // Typed names are only tidied when they match exactly, never replaced by a look-alike.
  let place = null;
  if (d.panchayat && d.panchayat !== (draft.panchayat || null)) {
    const heard = typed ? [d.panchayat] : [d.panchayat, ...placePhrases(alts)];
    place = places.matchPlace(heard);
    if (place && typed && place.score < 1) place = null;
    // A name of several words is only replaced by a place that sounds like all of it, so
    // "வேலம்பட்டி புது கிராமம்" isn't cut down to the village "வேலம்பட்டி".
    const wordCount = (s) => String(s || '').trim().split(/\s+/).length;
    if (place && wordCount(place.heard) < wordCount(d.panchayat)) place = null;
    if (place) d.panchayat = place.ta || place.en;
    applyPlace(d, place);
  }
  // "Which district?" when the place name is in several districts: only those districts count.
  if (expecting === 'district' && d.districtOptions && d.districtOptions.length) {
    const district = places.matchDistrict(alts, d.districtOptions);
    if (district) d.district = district;
  }
  let phoneNote = null;
  if (expecting === 'phone') ({ partial: d.phonePartial, note: phoneNote } = phoneTurn(alts, d, fresh.phone));
  if (expecting === 'landmark' && !fresh.landmark && said) {
    d.landmark = said.slice(0, 120);
    d.landmarkEn = null;
  }
  if (!expecting && said) d.description = (d.description ? `${d.description}. ${said}` : said).slice(0, 1000);

  return { draft: d, missing: getMissing(d), phoneNote, place };
}

places.load(key);
require('./localbodies').load(key);

module.exports = {
  key, taToLatin, tokenize, extractFields, extractPhone, getMissing, isStatusIntent, isForgot, detectYesNo, detectChange,
  parseTurn, validPhone, extractTicketDigits, isCertificateIntent, extractCertificateType, extractName, detectCorrection, joinWords,
};
