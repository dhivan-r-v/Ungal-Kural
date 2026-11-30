'use strict';
// Official email addresses of local bodies (server/localbodies.csv, downloaded 30 Nov 2026):
//   - municipalities, corporations and the 7 Regional Directors of Municipal Administration, from
//     https://www.tnurbantree.tn.gov.in/municipal-e-mail-ids/ (commr.<town>@tn.gov.in, rdma.<region>@tn.gov.in)
//   - town panchayats, from the Directorate of Town Panchayats list https://www.tn.gov.in/dtp/townpanchayats.pdf
//     (Executive Officers' addresses; only those whose address contains the town's name are kept,
//     because the PDF's columns are misaligned)
// Village panchayats publish no email; their complaints go to the Block Development Office.
const fs = require('fs');
const path = require('path');
const { parseCsv } = require('./places');

let ROWS = [];
let keyFn = (s) => String(s || '').toLowerCase();

function load(key, file = path.join(__dirname, 'localbodies.csv')) {
  if (key) keyFn = key;
  try {
    const [head, ...rows] = parseCsv(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
    ROWS = rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] || ''])));
  } catch { ROWS = []; }
  return ROWS.length;
}

const sound = (s) => keyFn(s || '').replace(/\s+/g, '').replace(/(.)\1+/g, '$1');

/** The contact row for a place of this kind, name (English) and district, or null. */
function find(kind, nameEn, district) {
  if (!kind || !nameEn) return null;
  const k = sound(nameEn);
  return ROWS.find((r) => r.kind === kind && sound(r.name_en) === k && (!district || !r.district || r.district === district)) || null;
}

/** Regional Director of Municipal Administration for a region name. */
const regional = (region) => (region ? ROWS.find((r) => r.kind === 'regional' && r.name_en === region) || null : null);

module.exports = { load, find, regional, count: () => ROWS.length };
