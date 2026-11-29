'use strict';
// Known place names, so a place the speech recogniser misheard can be matched by sound.
//
// Chrome's recogniser has no custom vocabulary: it turns a village name it doesn't know into the
// nearest common word ("அருமனை" → "அரண்மனை", palace). Fixing words one by one can't scale to
// thousands of panchayats, so instead every heard name is compared by sound with a list of real
// places, and the closest one is used when it is close enough. The citizen hears the name read back
// and can correct it.
//
// The list is server/places.csv (name_ta,name_en,district). The one in the repo is a short starter
// list; load the official list of village and town panchayats with scripts/import-places.js.
const fs = require('fs');
const path = require('path');

let PLACES = [];
let keyFn = null;

function parseCsv(text) {
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const cells = [];
    let cur = '';
    let q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) {
        if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c;
      } else if (c === '"') q = true;
      else if (c === ',') { cells.push(cur); cur = ''; } else cur += c;
    }
    cells.push(cur);
    rows.push(cells.map((s) => s.trim()));
  }
  return rows;
}

/** Load the list. `key` is the extractor's sound key, passed in to avoid a circular require. */
function load(key, file = process.env.PLACES_FILE || path.join(__dirname, 'places.csv')) {
  keyFn = key;
  PLACES = [];
  let rows;
  try { rows = parseCsv(fs.readFileSync(file, 'utf8').replace(/^﻿/, '')); } catch { return 0; }
  const head = rows.shift() || [];
  const col = (name) => head.indexOf(name);
  const [ta, en, district] = [col('name_ta'), col('name_en'), col('district')];
  for (const r of rows) {
    const place = { ta: r[ta] || null, en: r[en] || null, district: r[district] || null };
    if (!place.ta && !place.en) continue;
    place.keys = [...new Set([place.ta, place.en].filter(Boolean).map(compact))].filter((k) => k.length >= 3);
    PLACES.push(place);
  }
  return PLACES.length;
}

const compact = (s) => keyFn(s).replace(/\s+/g, '');

function distance(a, b) {
  if (Math.abs(a.length - b.length) > 4) return 99;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

/** 1 = same sound key; lower = more different. */
function similarity(heard, placeKey) {
  const k = compact(heard);
  if (k.length < 3) return 0;
  return 1 - distance(k, placeKey) / Math.max(k.length, placeKey.length);
}

/**
 * The known place that sounds most like any of the heard phrases, or null.
 * Short names must match more closely, since a short word sounds like many places.
 * Returns { ta, en, district, heard, score }.
 */
function matchPlace(heardPhrases) {
  if (!PLACES.length || !keyFn) return null;
  let best = null;
  for (const heard of new Set(heardPhrases.filter(Boolean))) {
    for (const p of PLACES) {
      for (const k of p.keys) {
        const score = similarity(heard, k);
        if (!best || score > best.score) best = { ...p, heard, score };
      }
    }
  }
  if (!best) return null;
  const need = best.keys.some((k) => k.length <= 5) ? 0.8 : 0.7;
  if (best.score < need) return null;
  const { keys, ...place } = best;
  return place;
}

module.exports = { load, matchPlace, parseCsv, count: () => PLACES.length };
