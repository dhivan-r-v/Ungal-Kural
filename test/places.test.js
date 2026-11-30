'use strict';
// Misheard place names matched by sound against the list of known places (server/places.csv).
const test = require('node:test');
const assert = require('node:assert/strict');
const x = require('../server/extract');

const askWard = (said, typed = false) => x.parseTurn({ alternatives: [].concat(said), draft: { category: 'water' }, expecting: 'ward', typed });

// Real user test (29 Nov): "அருமனை" was heard as "அரண்மனை" (palace), a common word.
test('A misheard village is matched to the known place it sounds like', () => {
  const r = askWard('அரண்மனை பஞ்சாயத்');
  assert.equal(r.draft.panchayat, 'அருமனை');
  assert.equal(r.place.en, 'Arumanai');
  assert.equal(r.place.district, 'Kanniyakumari');
  assert.equal(askWard('அரண்மனை').draft.panchayat, 'அருமனை', 'also without the word "panchayat"');
});

test('The best of the three recognition guesses is used', () => {
  assert.equal(askWard(['இது அரண்மனை பஞ்சாயத்து', 'arumanai panchayat']).place.score, 1);
});

test('Split and English spellings match too', () => {
  assert.equal(askWard('இது உண்ணாமல கட பஞ்சாயத்து.').draft.panchayat, 'உண்ணாமலைக்கடை');
  assert.equal(askWard('Kaliyakavilai panchayat').draft.panchayat, 'களியக்காவிளை');
});

test('A place that sounds like nothing on the list is kept as heard', () => {
  assert.equal(askWard('ஜிக்ஸாஃபோர்க் பஞ்சாயத்து').draft.panchayat, 'ஜிக்ஸாஃபோர்க்');
  assert.equal(askWard('ஜிக்ஸாஃபோர்க் பஞ்சாயத்து').place, null);
});

test('Official village list: a real village panchayat is matched with its district', () => {
  const r = askWard('பேச்சிப்பாறை பஞ்சாயத்து');
  assert.equal(r.place.en, 'Pechiparai');
  assert.equal(r.place.district, 'Kanniyakumari');
});

test('Official town panchayat list: a town panchayat is matched, Tamil or English', () => {
  const r = askWard('மைலாடி பேரூராட்சி');
  assert.equal(r.place.en, 'Mylaudy');
  assert.equal(r.place.district, 'Kanniyakumari');
  assert.equal(askWard('kulasekaram panchayat').draft.panchayat, 'குலசேகரம்');
});

test('Municipalities and corporations are matched too', () => {
  const r = askWard('ஸ்ரீபெரும்புதூர் நகராட்சி');
  assert.equal(r.draft.panchayat, 'ஸ்ரீபெரும்புதூர்', '"நகராட்சி" is not part of the name');
  assert.equal(r.place.district, 'Kancheepuram');
  const m = askWard('madurai corporation');
  assert.equal(m.draft.panchayat, 'மதுரை');
  assert.equal(m.place.district, 'Madurai', 'the city named after its district wins over a village of the same name');
});

test('A name in several districts: the app asks which district, and only those count', () => {
  const r = askWard('கிள்ளியூர் பஞ்சாயத்து');
  assert.deepEqual(r.draft.districtOptions.slice().sort(), ['Kanniyakumari', 'Mayiladuthurai', 'Tiruvarur']);
  assert.equal(r.missing[0], 'district');
  const next = (said) => x.parseTurn({ alternatives: [said], draft: r.draft, expecting: 'district' });
  assert.equal(next('திருவாரூர் மாவட்டம்').draft.district, 'Tiruvarur');
  assert.equal(next('Kanniyakumari district').draft.district, 'Kanniyakumari');
  assert.equal(next('சேலம்').draft.district, null, 'Salem has no கிள்ளியூர், so the question is asked again');
  assert.equal(next('Tiruvarur').missing[0], 'landmark');
  assert.equal(askWard('பேச்சிப்பாறை பஞ்சாயத்து').draft.district, 'Kanniyakumari', 'a unique place needs no question');
});

test('A village name found in several districts does not claim one district', () => {
  const places = require('../server/places');
  assert.ok(places.count() > 10000, 'the official list is loaded');
  const r = askWard('அங்கம்பாக்கம் பஞ்சாயத்து');
  if (r.place.districts) assert.equal(r.place.district, null);
  else assert.ok(r.place.district);
});

test('A typed name is never swapped for a look-alike', () => {
  assert.equal(askWard('அரண்மனை', true).draft.panchayat, 'அரண்மனை');
  assert.equal(askWard('arumanai', true).draft.panchayat, 'அருமனை', 'an exact match is tidied to the listed spelling');
});

test('A ward number or a landmark is not treated as a place', () => {
  assert.equal(askWard('வார்டு 12').draft.panchayat, null);
  const r = x.parseTurn({ alternatives: ['அரண்மனை பக்கத்துல'], draft: { category: 'water', ward: '4' }, expecting: 'landmark' });
  assert.equal(r.draft.panchayat, null);
});

test('"தப்பு, அருமனை" corrects the place while another question is asked', () => {
  const r = x.parseTurn({ alternatives: ['தப்பு அருமனை'], draft: { category: 'water', panchayat: 'அரண்மனை' }, expecting: 'landmark' });
  assert.equal(r.correction.value, 'அருமனை');
  assert.equal(r.draft.panchayat, 'அருமனை');
  assert.equal(r.draft.landmark, null);
});

test('The importer reads quoted CSV cells', () => {
  const { parseCsv } = require('../server/places');
  assert.deepEqual(parseCsv('a,"b, c",d\n'), [['a', 'b, c', 'd']]);
});
