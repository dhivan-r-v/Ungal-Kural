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
//   Kind         - "kind": village_panchayat, town_panchayat, municipality or corporation (optional)
//   Block        - "block": the development block of a village panchayat (optional)
// Rows already in the list, or that sound the same as a place in the same district, are skipped.
// Restart the app afterwards.
const fs = require('fs');
const path = require('path');
const { parseCsv } = require('../server/places');
const { key } = require('../server/extract');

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
// One row per place: the same village name in two districts is two places.
const idOf = (ta, en, district) => `${ta || ''}|${(en || '').toLowerCase()}|${(district || '').toLowerCase()}`;
const seen = new Set(existing.map((r) => idOf(r[0], r[1], r[2])));
// Also skip a place that sounds the same as one already listed in that district, so a town panchayat
// spelt "உண்ணாமலைக் கடை" / "Unamalaikadai" doesn't sit next to "உண்ணாமலைக்கடை" / "Unnamalaikadai".
const sound = (s) => key(s || '').replace(/\s+/g, '');
const soundIds = (ta, en, district) => [ta && `ta:${sound(ta)}`, en && `en:${sound(en)}`].filter(Boolean).map((s) => `${s}|${(district || '').toLowerCase()}`);
const rows = existing.map((r) => [r[0] || '', r[1] || '', r[2] || '', r[3] || '', r[4] || '']);
// Sound id → row, so a duplicate can still fill in a missing kind or block.
const heard = new Map(rows.flatMap((r) => soundIds(r[0], r[1], r[2]).map((s) => [s, r])));
const KINDS = ['village_panchayat', 'town_panchayat', 'municipality', 'corporation'];
let enriched = 0;
let added = 0;

for (const file of files) {
  const [head = [], ...data] = parseCsv(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
  // Tamil name of the place itself, never "District Name (Tamil)" or "Block Name (Tamil)".
  const isTa = (x) => x.includes('tamil') || x.includes('local language');
  const notUnit = (x) => !x.includes('district') && !x.includes('block') && !x.includes('state') && !x.includes('taluk');
  const ta = pick(head, [
    (x) => x === 'name_ta',
    (x) => isTa(x) && /village|panchayat|local ?body|town/.test(x) && notUnit(x),
    (x) => isTa(x) && notUnit(x),
  ]);
  const district = pick(head, [
    (x) => x === 'district',
    (x) => x.includes('district') && x.includes('name') && !isTa(x),
    (x) => x.includes('district') && !x.includes('code') && !isTa(x),
  ]);
  const kind = pick(head, [(x) => x === 'kind' || x === 'type']);
  const block = pick(head, [(x) => x === 'block', (x) => x.includes('block') && x.includes('name') && !isTa(x)]);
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
    const dist = district >= 0 ? (r[district] || '') : '';
    const nkind = kind >= 0 && KINDS.includes(r[kind]) ? r[kind] : '';
    const nblock = block >= 0 ? (r[block] || '') : '';
    const id = idOf(nta, nen, dist);
    const ids = soundIds(nta, nen, dist);
    const dup = dist && ids.map((s) => heard.get(s)).find(Boolean);
    if (dup) {
      if ((!dup[3] && nkind) || (!dup[4] && nblock)) { dup[3] = dup[3] || nkind; dup[4] = dup[4] || nblock; enriched += 1; }
      continue;
    }
    if (seen.has(id)) continue;
    seen.add(id);
    const row = [nta, nen, dist, nkind, nblock];
    ids.forEach((s) => heard.set(s, row));
    rows.push(row);
    added += 1;
  }
}

fs.writeFileSync(OUT, `name_ta,name_en,district,kind,block\n${rows.map((r) => r.map((c) => csvCell(c || '')).join(',')).join('\n')}\n`);
console.log(`Added ${added} places, filled in type or block for ${enriched}; ${rows.length} in ${path.relative(process.cwd(), OUT)}.`);
