'use strict';
// Certificate applications by voice, and the ID check that compares a card with what was spoken.
const test = require('node:test');
const assert = require('node:assert/strict');
const x = require('../server/extract');
const { verifyIdAgainstSpoken, maskedId } = require('../server/idcheck');

const ASKS = [
  ['எனக்கு வருமானச் சான்றிதழ் வேண்டும். என் பெயர் முருகன். வார்டு 5', 'income', 'முருகன்'],
  ['enakku community certificate venum, en peyar Lakshmi Devi', 'community', 'Lakshmi Devi'],
  ['I want to apply for a nativity certificate, my name is Priya', 'nativity', 'Priya'],
  ['பிறப்புச் சான்றிதழ் வேணும்', 'birth', null],
  ['iruppida sanrithal venum', 'nativity', null],
  ['SC certificate venum', 'community', null],
  // Real user test (29 Nov): English words written in Tamil script by Chrome's ta-IN recognition.
  ['கம்யூனிட்டி சர்டிபிகேட் அப்ளை பண்ணனும்', 'community', null],
  ['நேட்டிவிட்டி சர்டிபிகேட் வேணும்', 'nativity', null],
  ['இன்கம் சர்டிபிகேட் அப்ளை பண்ணனும்', 'income', null],
];

for (const [said, type, name] of ASKS) {
  test(`Certificate request: "${said}"`, () => {
    assert.equal(x.isCertificateIntent([said]), true);
    const { draft } = x.parseTurn({ alternatives: [said], draft: { recordType: 'certificate' } });
    assert.equal(draft.certificateType, type);
    assert.equal(draft.applicantName, name);
    assert.equal(draft.category, null, 'a certificate never gets a complaint category');
  });
}

for (const said of [
  'எங்க தெருவுல மூணு வாரமா தண்ணி வரல. கோவில் பின்னாடி, வார்டு 12.',
  '1st street ward 12 thanni varala',
  'street light eriyala, school pakkathula',
  'en pension innum varala',
]) {
  test(`Ordinary complaint is not a certificate request: "${said}"`, () => {
    assert.equal(x.isCertificateIntent([said]), false);
  });
}

test('Abbreviations like "st" pick a type only inside a certificate request', () => {
  assert.equal(x.extractCertificateType(['2nd st ward 4']), null);
  assert.equal(x.extractCertificateType(['bc certificate'], false), 'community');
});

test('Certificate asks for type, name, full address and phone, in that order', () => {
  assert.deepEqual(x.getMissing({ recordType: 'certificate' }), ['certificateType', 'applicantName', 'address', 'phone']);
  assert.deepEqual(x.getMissing({ recordType: 'certificate', certificateType: 'income', applicantName: 'Ravi', landmark: '4, Kovil St', phone: '9876543210' }), []);
});

test('A bare name answers "whose name?"; fillers are dropped', () => {
  const ask = (said) => x.parseTurn({
    alternatives: [said], draft: { recordType: 'certificate', certificateType: 'income' }, expecting: 'applicantName',
  }).draft.applicantName;
  assert.equal(ask('Ravi'), 'Ravi');
  assert.equal(ask('என் பெயர் செல்வி'), 'செல்வி');
  assert.equal(ask('my name is Anitha Kumari'), 'Anitha Kumari');
});

test('A full certificate request in one breath leaves only the address to ask', () => {
  const { draft, missing } = x.parseTurn({
    alternatives: ['income certificate venum, en peyar Ravi, ward 7, number 98765 43210'], draft: { recordType: 'certificate' },
  });
  assert.equal(draft.applicantName, 'Ravi');
  assert.equal(draft.ward, '7');
  assert.equal(draft.phone, '9876543210');
  assert.deepEqual(missing, ['address']);
});

// ------------------------------------------------------------ real user test (29 Nov): name spelled out, address, "register"

const { englishName, romaniseWord, joinName } = require('../server/translit');
const askName = (said) => x.parseTurn({
  alternatives: [said], draft: { recordType: 'certificate', certificateType: 'nativity' }, expecting: 'applicantName',
}).draft.applicantName;

for (const [said, name] of [
  ['ஆர் ஏ ஜே', 'Raj'], // R-A-J spelled out, written by Chrome in Tamil script
  ['என் பெயர் ஆர் ஏ ஜே', 'Raj'],
  ['பி ராஜேஷ்', 'P. ராஜேஷ்'],
  ['கே எஸ் முருகன்', 'K. S. முருகன்'],
  ['my name is R Rajesh', 'R. Rajesh'],
  ['ராஜேஷ்', 'ராஜேஷ்'],
]) {
  test(`Name: "${said}" → ${name}`, () => assert.equal(askName(said), name));
}

test('English spelling of Tamil names for the English letter', () => {
  const pairs = { 'முருகன்': 'Murugan', 'லக்ஷ்மி': 'Lakshmi', 'மஞ்சு': 'Manju', 'முத்து': 'Muthu', 'செல்வி': 'Selvi',
    'கண்ணன்': 'Kannan', 'ராஜேஷ்': 'Rajesh', 'கார்த்திக்': 'Karthik', 'விஜய்': 'Vijay', 'மீனா': 'Meena' };
  for (const [ta, en] of Object.entries(pairs)) assert.equal(romaniseWord(ta), en);
  assert.equal(englishName('K. S. முருகன்'), 'K. S. Murugan');
  assert.equal(englishName('lakshmi devi'), 'Lakshmi Devi');
  assert.equal(joinName(['ஆர்', 'ஏ', 'ஜே']), 'Raj');
  assert.equal(require('../server/translit').englishText('12, கோவில் தெரு, உண்ணாமலை'), '12, Kovil Theru, Unnamalai');
});

test('Address answer is kept whole; a ward inside it is picked up; stray words are not a landmark', () => {
  const { draft } = x.parseTurn({
    alternatives: ['12வது வார்டு, கோவில் தெரு, உண்ணாமலை'], draft: { recordType: 'certificate', certificateType: 'nativity', applicantName: 'Raj' }, expecting: 'address',
  });
  assert.equal(draft.landmark, '12வது வார்டு, கோவில் தெரு, உண்ணாமலை');
  assert.equal(draft.ward, '12');
  const opening = x.parseTurn({ alternatives: ['நேட்டிவிட்டி சர்டிபிகேட் கடை பக்கத்துல'], draft: { recordType: 'certificate' } });
  assert.equal(opening.draft.landmark, null);
});

test('"register" said in Tamil script confirms the application', () => {
  assert.equal(x.detectYesNo(['யார் ரிஜிஸ்டர்']), 'YES');
  assert.equal(x.detectYesNo(['ரிஜிஸ்டர் பண்ணுங்க']), 'YES');
  assert.equal(x.detectYesNo(['ரிஜிஸ்டர் வேண்டாம்']), 'NO');
});

test('"Change the name" after a no', () => {
  assert.equal(x.detectChange(['name maathanum']).field, 'applicantName');
  assert.equal(x.detectChange(['ward maathanum']).field, 'ward');
});

// ------------------------------------------------------------ ID check

const CARD = 'GOVERNMENT OF INDIA\nMURUGAN K\nDOB: 12/04/1975\n1234 5678 9012\nAddress: 14, Kovil Street, Ayyampalayam Panchayat';

test('ID check: Tamil-script spoken name matches an English card, by sound', () => {
  const r = verifyIdAgainstSpoken(CARD, { applicantName: 'முருகன்', landmark: 'கோவில் பின்னாடி' });
  assert.equal(r.nameMatch, true);
  assert.equal(r.addressMatch, true);
  assert.equal(r.kycStatus, 'matched');
});

test('ID check: Tamil-script village matches its English spelling despite vowel differences', () => {
  const r = verifyIdAgainstSpoken(CARD, { applicantName: 'முருகன்', panchayat: 'அய்யம்பாளையம்' });
  assert.equal(r.addressMatch, true);
  assert.equal(r.kycStatus, 'matched');
});

test('ID check: wrong name but right village is only a partial match', () => {
  const r = verifyIdAgainstSpoken(CARD, { applicantName: 'Lakshmi', panchayat: 'Ayyampalayam' });
  assert.equal(r.kycStatus, 'partial');
});

test('ID check: no address spoken means the address is not checked, so at most partial', () => {
  const r = verifyIdAgainstSpoken(CARD, { applicantName: 'Murugan' });
  assert.equal(r.addressMatch, null);
  assert.equal(r.kycStatus, 'partial');
});

test('ID check: generic words like "street" or "ward" never count as an address match', () => {
  const r = verifyIdAgainstSpoken('RAVI\nMain Street, Ward 4', { applicantName: 'Selvi', landmark: 'school street' });
  assert.equal(r.addressMatch, false);
  assert.equal(r.kycStatus, 'not_matched');
});

test('ID numbers are masked before storing', () => {
  assert.equal(maskedId(CARD), 'XXXX-XXXX-9012');
  assert.equal(maskedId('EPIC No ABC1234567'), 'ABCXXX4567');
  assert.equal(maskedId('no number here'), null);
  assert.ok(!JSON.stringify(verifyIdAgainstSpoken(CARD, { applicantName: 'Murugan' })).includes('5678'));
});

// User test (30 Nov, the tester's brother): "ஓபிசி செர்டிபிகேட் அப்ளை பண்ணணும்" was asked "which certificate?" again.
test('OBC, first graduate and legal heir certificates are understood, in Tamil script too', () => {
  const ask = (said) => x.parseTurn({ alternatives: [said], draft: { recordType: 'certificate' }, expecting: 'certificateType' }).draft.certificateType;
  assert.equal(ask('ஓபிசி செர்டிபிகேட் அப்ளை பண்ணணும்.'), 'obc');
  assert.equal(ask('ஓ பி சி'), 'obc');
  assert.equal(ask('OBC certificate'), 'obc');
  assert.equal(ask('எம்பிசி'), 'community');
  assert.equal(ask('லீகல் ஹேர் சர்டிபிகேட்'), 'legal_heir');
  assert.equal(ask('வாரிசு சான்றிதழ்'), 'legal_heir');
  assert.equal(ask('முதல் பட்டதாரி சான்றிதழ்'), 'first_graduate');
  assert.equal(ask('first graduate certificate'), 'first_graduate');
  const open = x.parseTurn({ alternatives: ['ஓபிசி செர்டிபிகேட் அப்ளை பண்ணணும்.'], draft: { recordType: 'certificate' }, expecting: null });
  assert.equal(open.draft.certificateType, 'obc', 'from the first sentence, so the question is not asked');
});

test('A certificate not on the list is kept in the citizen\'s words', () => {
  const r = x.parseTurn({ alternatives: ['சால்வன்சி சர்டிபிகேட்'], draft: { recordType: 'certificate' }, expecting: 'certificateType' });
  assert.equal(r.draft.certificateType, 'other');
  assert.equal(r.draft.certificateName, 'சால்வன்சி');
  const none = x.parseTurn({ alternatives: ['ம்ம்'], draft: { recordType: 'certificate' }, expecting: 'certificateType' });
  assert.equal(none.draft.certificateType, null, 'no certificate word: the question is asked again');
});
