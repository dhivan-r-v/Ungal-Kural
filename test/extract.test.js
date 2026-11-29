'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const x = require('../server/extract');

// Each case: what a citizen might say (as the browser would transcribe it) and the fields we expect.
const COMPLAINTS = [
  {
    name: 'Tamil script: water, ward, landmark, weeks',
    say: 'எங்கள் தெருவில் மூணு வாரமா தண்ணி வரல, கோவில் பின்னாடி இருக்கிற தெரு, வார்டு 12',
    expect: { category: 'water', ward: '12', durationDays: 21, landmark: 'கோவில் பின்னாடி', landmarkEn: 'behind the temple' },
  },
  {
    name: 'Tanglish: same complaint romanised',
    say: 'Engal theruvil moonu vaaramaa thanni varala, kovil pinnaadi irukkura theru, ward 12',
    expect: { category: 'water', ward: '12', durationDays: 21, landmark: 'kovil pinnaadi', language: 'tanglish' },
  },
  {
    name: 'English: water, bus stand, ward 7',
    say: 'No water supply for 2 weeks near the bus stand in ward 7',
    expect: { category: 'water', ward: '7', durationDays: 14, landmarkEn: 'near the bus stand', language: 'en' },
  },
  {
    name: 'Tanglish streetlight: "theru vilakku" is not roads, "eriyala" is not a pond',
    say: 'theru vilakku eriyala oru maasama, school ethire',
    expect: { category: 'streetlight', durationDays: 30, landmarkEn: 'opposite the school' },
  },
  {
    name: 'Tamil streetlight with "5வது வார்டு"',
    say: 'தெரு விளக்கு எரியல, பள்ளி எதிரே, 5வது வார்டு',
    expect: { category: 'streetlight', ward: '5', landmarkEn: 'opposite the school' },
  },
  {
    name: 'Drainage entering the house is urgent',
    say: 'Sakkadai overflow aagi veetukulla varudhu, ration kadai pakkathula',
    expect: { category: 'drainage', urgency: 'high', landmarkEn: 'near the ration shop' },
  },
  {
    name: 'Garbage for two days near the market',
    say: 'Kuppai edukkala rendu naala, market kitta',
    expect: { category: 'garbage', durationDays: 2, landmarkEn: 'near the market', urgency: 'normal' },
  },
  {
    name: 'English roads with accident risk',
    say: 'Big pothole on the main road opposite the church, accident risk',
    expect: { category: 'roads', urgency: 'high', landmarkEn: 'opposite the church' },
  },
  {
    name: 'Tamil pension for three months',
    say: 'எனக்கு மூணு மாசமா பென்ஷன் வரல',
    expect: { category: 'pension', durationDays: 90 },
  },
  {
    name: 'Fallen wire near children is urgent electricity',
    say: 'current wire vizhundhu kedakku, kuzhandhaigal vilaiyaadura idam',
    expect: { category: 'streetlight', urgency: 'high' },
  },
  {
    name: 'Panchayat name, no ward number',
    say: 'Keezhur panchayat la thanni varala',
    expect: { category: 'water', panchayat: 'Keezhur', ward: null },
  },
  {
    name: '"romba" and "school" alone do not make it urgent',
    say: 'romba naala road damage, school pakkathula',
    expect: { category: 'roads', urgency: 'normal', landmarkEn: 'near the school' },
  },
];

for (const c of COMPLAINTS) {
  test(c.name, () => {
    const got = x.extractFields([c.say]);
    for (const [field, want] of Object.entries(c.expect)) {
      assert.equal(got[field], want, `${field}: got ${JSON.stringify(got[field])}`);
    }
  });
}

test('Phone spoken as Tanglish number words', () => {
  assert.equal(x.extractPhone(['onbathu ettu ezhu aaru anju naalu moonu rendu onnu poojyam']), '9876543210');
});

test('Phone spoken in two chunks, with "number" before it', () => {
  assert.equal(x.extractPhone(['my number is 98765 43210']), '9876543210');
  assert.equal(x.extractPhone(['ward 12, phone 9876543210']), '9876543210');
});

test('Number words never corrupt other words ("phone" does not become "ph 1")', () => {
  assert.equal(x.extractPhone(['phone illa, no one is home']), null);
});

test('Status intent needs a status phrase, not just "pugar"', () => {
  assert.equal(x.isStatusIntent(['En pugar enna aachu?']), true);
  assert.equal(x.isStatusIntent(['என் புகார் என்ன ஆச்சு']), true);
  assert.equal(x.isStatusIntent(['Naan pugar kodukkanum, thanni varala']), false);
});

test('Yes / no at confirmation', () => {
  assert.equal(x.detectYesNo(['ஆமா']), 'YES');
  assert.equal(x.detectYesNo(['aama seri']), 'YES');
  assert.equal(x.detectYesNo(['yes please file it']), 'YES');
  assert.equal(x.detectYesNo(['illa, thappu']), 'NO');
  assert.equal(x.detectYesNo(['not correct']), 'NO');
  assert.equal(x.detectYesNo(['my phone is new']), 'UNKNOWN');
  assert.equal(x.detectYesNo(['hmm']), 'UNKNOWN');
});

test('Follow-up answers fill the field that was asked for', () => {
  const base = { category: 'water', landmark: 'kovil pinnaadi' };
  assert.equal(x.parseTurn({ alternatives: ['பன்னிரண்டு'], draft: base, expecting: 'ward' }).draft.ward, '12');
  const lm = x.parseTurn({ alternatives: ['Murugan medical store'], draft: { category: 'water', ward: '3' }, expecting: 'landmark' });
  assert.equal(lm.draft.landmark, 'Murugan medical store');
  assert.deepEqual(lm.missing, ['phone']);
});

test('Change request after "no"', () => {
  assert.deepEqual(x.detectChange(['ward maathunga']), { field: 'ward', cancel: false });
  assert.deepEqual(x.detectChange(['phone number thappu']), { field: 'phone', cancel: false });
  assert.deepEqual(x.detectChange(['vendaam, cancel']), { field: null, cancel: true });
});

// ---------------------------------------------------------------- phone numbers as Chrome writes them
const PHONE_SAYINGS = [
  ['98765 43210', 'digit groups'],
  ['+91 98765-43210', 'country code and dash'],
  ['௯௮௭௬௫ ௪௩௨௧௦', 'Tamil numerals'],
  ['ஒம்பது எட்டு ஏழு ஆறு அஞ்சு நாலு மூணு ரெண்டு ஒன்னு சைபர்', 'colloquial Tamil words'],
  ['நைன் எய்ட் செவன் சிக்ஸ் ஃபைவ் ஃபோர் த்ரீ டூ ஒன் ஜீரோ', 'English digits in Tamil script'],
  ['ninety eight seventy six fifty four thirty two ten', 'English pairs'],
  ['தொண்ணூத்தி எட்டு எழுபத்தி ஆறு ஐம்பத்தி நாலு முப்பத்தி ரெண்டு பத்து', 'Tamil pairs'],
  ['nine eight seven six five four three two one zero', 'English words'],
  ['என் நம்பர் 98765 அப்புறம் 43210', 'filler word between groups'],
];
for (const [said, why] of PHONE_SAYINGS) {
  test(`Phone answer, ${why}: "${said}"`, () => {
    const { draft, missing } = x.parseTurn({ alternatives: [said], draft: { category: 'water', ward: '12', landmark: 'kovil' }, expecting: 'phone' });
    assert.equal(draft.phone, '9876543210');
    assert.deepEqual(missing, []);
  });
}

test('Phone with "double" and "triple"', () => {
  const { draft } = x.parseTurn({ alternatives: ['nine double eight seven triple six five four zero'], draft: {}, expecting: 'phone' });
  assert.equal(draft.phone, '9887666540');
  assert.equal(x.extractPhone(['ஒம்பது டபுள் எட்டு ஏழு ட்ரிபிள் ஆறு அஞ்சு நாலு சைபர்']), '9887666540');
});

test('Phone said in two halves adds up across turns', () => {
  const base = { category: 'water', ward: '12', landmark: 'kovil' };
  const first = x.parseTurn({ alternatives: ['98765'], draft: base, expecting: 'phone' });
  assert.equal(first.draft.phone, null);
  assert.equal(first.draft.phonePartial, '98765');
  const second = x.parseTurn({ alternatives: ['43210'], draft: first.draft, expecting: 'phone' });
  assert.equal(second.draft.phone, '9876543210');
  assert.equal(second.draft.phonePartial, '');
});

test('A fresh full number replaces a wrong partial', () => {
  const { draft } = x.parseTurn({ alternatives: ['98765 43210'], draft: { phonePartial: '123' }, expecting: 'phone' });
  assert.equal(draft.phone, '9876543210');
});

test('Ward numbers in pairs: "இருபத்தி மூணு" is 23', () => {
  assert.equal(x.extractFields(['வார்டு இருபத்தி மூணு தண்ணி வரல']).ward, '23');
});

test('Phone halves keep adding up; leading zeros are dropped (real session: "009", "4567827", "201")', () => {
  const base = { category: 'water', ward: '12', landmark: 'kovil' };
  const a = x.parseTurn({ alternatives: ['009'], draft: base, expecting: 'phone' });
  assert.equal(a.draft.phonePartial, '9');
  const b = x.parseTurn({ alternatives: ['4 5 6 7 8 2 7'], draft: a.draft, expecting: 'phone' });
  assert.equal(b.draft.phonePartial, '94567827');
  assert.equal(b.phoneNote, null);
  const c = x.parseTurn({ alternatives: ['2 01'], draft: b.draft, expecting: 'phone' });
  assert.equal(c.draft.phone, null);
  assert.deepEqual(c.phoneNote, { problem: 'too_long', heard: '94567827201' });
  assert.equal(c.draft.phonePartial, '');
});

test('Halves that complete a valid number', () => {
  const a = x.parseTurn({ alternatives: ['0 9 4 5 6 7'], draft: {}, expecting: 'phone' });
  assert.equal(a.draft.phonePartial, '94567');
  const b = x.parseTurn({ alternatives: ['8 2 7 2 0'], draft: a.draft, expecting: 'phone' });
  assert.equal(b.draft.phone, '9456782720');
});

test('A number that cannot start a mobile number is reported, not kept', () => {
  const r = x.parseTurn({ alternatives: ['4567827'], draft: {}, expecting: 'phone' });
  assert.deepEqual(r.phoneNote, { problem: 'bad_start', heard: '4567827' });
  assert.equal(r.draft.phonePartial, '');
});

test('+91 prefix split over two turns', () => {
  const a = x.parseTurn({ alternatives: ['plus 91 98765'], draft: {}, expecting: 'phone' });
  const b = x.parseTurn({ alternatives: ['43210'], draft: a.draft, expecting: 'phone' });
  assert.equal(b.draft.phone, '9876543210');
});

// ---------------------------------------------------------------- confirming at the read-back (real phrases)
const SAYS_YES = ['எஸ்', 'yes', 'ஃபைல் பண்ணு', 'file pannu', 'ஆமா ஃபைல் பண்ணிடு', 'ama file pannidu', 'ஆமா', 'ama',
  'ஆ ஃபைல் பண்ணு', 'ah file pannu', 'ok sile file', 'ஓகே', 'சரி ஃபைல் பண்ணு', 'sari file pannu', 'கரெக்ட்',
  'பதிவு பண்ணுங்க', 'no problem, file pannunga', 'பிரச்சனை இல்ல, போடுங்க'];
const SAYS_NO = ['இல்லை', 'நோ', 'no', 'தப்பா இருக்கு', 'ராங்', 'file pannaadheenga', 'பண்ணாதீங்க', 'வார்டு மாத்துங்க',
  'மாத்தி பண்ணு', 'சரியில்லை', 'வேணாம்', 'cancel'];
for (const s of SAYS_YES) test(`Confirm YES: "${s}"`, () => assert.equal(x.detectYesNo([s]), 'YES'));
for (const s of SAYS_NO) test(`Confirm NO: "${s}"`, () => assert.equal(x.detectYesNo([s]), 'NO'));

test('"ஃ" is not read as "k": ஃபைல் and ஃபோர் work', () => {
  assert.equal(x.detectYesNo(['ஃபைல்']), 'YES');
  assert.equal(x.extractPhone(['ஒம்பது எட்டு ஏழு ஆறு அஞ்சு ஃபோர் மூணு ரெண்டு ஒன்னு சைபர்']), '9876543210');
});

// ------------------------------------------------------------ real user test (29 Nov): a place name split in two, then corrected by voice

test('Panchayat name of two words is kept whole', () => {
  const ask = (said) => x.parseTurn({ alternatives: [said], draft: { category: 'water' }, expecting: 'ward' }).draft.panchayat;
  assert.equal(ask('இது உண்ணாமல கட பஞ்சாயத்து.'), 'உண்ணாமலைக்கடை', 'split name, matched to the known place');
  assert.equal(ask('இது வேலம்பட்டி புது கிராமம் பஞ்சாயத்து'), 'வேலம்பட்டி புது கிராமம்', 'unknown names keep up to 3 words');
  assert.equal(ask('எங்க ஊர் சிறுமுகை பஞ்சாயத்து'), 'சிறுமுகை');
  assert.equal(ask('ward 4 Ayyampalayam panchayat'), 'அய்யம்பாளையம்', 'an English name on the official list gets its Tamil spelling');
});

test('"It is one word" fixes the earlier place name and is not taken as the landmark', () => {
  let r = x.parseTurn({ alternatives: ['தனி பிரச்சனை இருக்கு.'], draft: {} });
  r = x.parseTurn({ alternatives: ['இது உண்ணாமல கட பஞ்சாயத்து.'], draft: r.draft, expecting: 'ward' });
  r = x.parseTurn({ alternatives: ['உண்ணாமலை கடை வந்துட்டு உண்ணாமலை கடை அது வந்து ஒரு வார்த்தை'], draft: r.draft, expecting: 'landmark' });
  assert.deepEqual(r.correction, { field: 'panchayat', value: 'உண்ணாமலைக்கடை' });
  assert.equal(r.draft.panchayat, 'உண்ணாமலைக்கடை');
  assert.equal(r.draft.landmark, null);
  assert.equal(r.missing[0], 'landmark', 'the same question is asked again');
});

test('One-word corrections in English and on their own', () => {
  const fix = (said, draft) => x.parseTurn({ alternatives: [said], draft: { category: 'water', ...draft }, expecting: 'landmark' }).correction;
  assert.deepEqual(fix('அது ஒரு வார்த்தை', { panchayat: 'உண்ணாமலை கடை' }), { field: 'panchayat', value: 'உண்ணாமலைக்கடை' });
  assert.deepEqual(fix('it is one word', { panchayat: 'Unnamalai Kadai' }), { field: 'panchayat', value: 'Unnamalaikadai' });
  assert.equal(fix('கோவில் பின்னாடி ஒரு கடை', { panchayat: 'உண்ணாமலைக்கடை' }), undefined, 'an ordinary landmark is not a correction');
});
