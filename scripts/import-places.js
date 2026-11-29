#!/usr/bin/env node
'use strict';
// Add place names from an official CSV to server/places.csv, so misheard village names can be matched.
//
//   node scripts/import-places.js <file.csv> [more.csv ...]
//
// Works with exports such as the Local Government Directory (lgdirectory.gov.in) lists of village
// and town panchayats, or the Tamil Nadu open data lists. Columns are found by their headings:
//   Tamil name   - a heading with "tamil", "local" or "name_ta"   (optional)
//   English name - a heading with "name" (village / panchayat / local body / town), or "name_en"
//   District     - a heading with "district"                       (optional)
// Rows already in the list are skipped. Restart the app afterwards.
const fs = require('fs');
const path = require('path');
const { parseCsv } = require('../server/places');

const OUT = path.join(__dirname, '..', 'server', 'places.csv');

function pick(head, tests) {
  const h = head.map((x) => x.toLowerCase());
  for (const t of tests) { const i = h.findIndex(t); if (i >= 0) return i; }
  return -1;
}

const csvCell = (s) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

const files = process.argv.slice(2);
if (!files.length) {
  console.error('Usage: node scripts/import-places.js <file.csv> [more.csv ...]');
  process.exit(1);
}

const existing = fs.existsSync(OUT) ? parseCsv(fs.readFileSync(OUT, 'utf8').replace(/^﻿/, '')).slice(1) : [];
const seen = new Set(existing.flatMap((r) => [r[0] && `ta:${r[0]}`, r[1] && `en:${r[1].toLowerCase()}`]).filter(Boolean));
const rows = [...existing];
let added = 0;

for (const file of files) {
  const [head = [], ...data] = parseCsv(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
  const ta = pick(head, [(x) => x === 'name_ta', (x) => x.includes('tamil'), (x) => x.includes('local language')]);
  const district = pick(head, [(x) => x.includes('district') && x.includes('name'), (x) => x.includes('district') && !x.includes('code')]);
  const en = pick(head, [
    (x) => x === 'name_en',
    (x) => /(village|panchayat|local ?body|town).*name|name.*(village|panchayat|local ?body|town)/.test(x) && !x.includes('local language') && !x.includes('tamil') && !x.includes('district'),
    (x) => x.includes('name') && !x.includes('district') && !x.includes('tamil') && !x.includes('local') && !x.includes('block') && !x.includes('state'),
  ]);
  if (ta < 0 && en < 0) {
    console.error(`${file}: no name column found in headings: ${head.join(', ')}`);
    continue;
  }
  console.log(`${file}: Tamil = ${head[ta] || '-'}, English = ${head[en] || '-'}, district = ${head[district] || '-'}`);
  for (const r of data) {
    const nta = ta >= 0 ? (r[ta] || '') : '';
    const nen = en >= 0 ? (r[en] || '').replace(/\b(village|town)?\s*panchayat\b/i, '').trim() : '';
    if (!nta && !nen) continue;
    const ids = [nta && `ta:${nta}`, nen && `en:${nen.toLowerCase()}`].filter(Boolean);
    if (ids.some((id) => seen.has(id))) continue;
    ids.forEach((id) => seen.add(id));
    rows.push([nta, nen, district >= 0 ? (r[district] || '') : '']);
    added += 1;
  }
}

fs.writeFileSync(OUT, `name_ta,name_en,district\n${rows.map((r) => r.slice(0, 3).map((c) => csvCell(c || '')).join(',')).join('\n')}\n`);
console.log(`Added ${added} places; ${rows.length} in ${path.relative(process.cwd(), OUT)}.`);
