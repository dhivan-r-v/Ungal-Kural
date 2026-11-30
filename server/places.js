'use strict';
// Known place names, so a place the speech recogniser misheard can be matched by sound.
//
// Chrome's recogniser has no custom vocabulary: it turns a village name it doesn't know into the
// nearest common word ("அருமனை" → "அரண்மனை", palace). Fixing words one by one can't scale to
// thousands of panchayats, so instead every heard name is compared by sound with a list of real
// places, and the closest one is used when it is close enough. The citizen hears the name read back
// and can correct it.
//
// The list is server/places.csv (name_ta,name_en,district): every village panchayat of Tamil Nadu from
// tnrd.tn.gov.in, every town panchayat (tn.gov.in/dtp), municipality and corporation (tnurbantree). Add more with
// scripts/import-places.js.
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
  const [ta, en, district, kind, block] = [col('name_ta'), col('name_en'), col('district'), col('kind'), col('block')];
  for (const r of rows) {
    const place = { ta: r[ta] || null, en: r[en] || null, district: r[district] || null, kind: r[kind] || null, block: r[block] || null };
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
  const phrases = [...new Set(heardPhrases.filter(Boolean))];
  // A fragment of what was heard ("உண்ணாமல" from "உண்ணாமல கட") must beat the whole phrase clearly,
  // or a long list always has some short village that fits the fragment.
  const longest = Math.max(1, ...phrases.map((h) => compact(h).length));
  let best = null;
  const ties = [];
  for (const heard of phrases) {
    const coverage = compact(heard).length / longest;
    for (const p of PLACES) {
      for (const k of p.keys) {
        const score = similarity(heard, k);
        const rank = score - 0.25 * (1 - coverage);
        if (!best || rank > best.rank + 1e-9) { best = { ...p, heard, score, rank }; ties.length = 0; ties.push(p); }
        else if (Math.abs(rank - best.rank) < 1e-9 && (p.ta === best.ta || p.en === best.en)) ties.push(p);
      }
    }
  }
  if (!best) return null;
  const need = best.keys.some((k) => k.length <= 5) ? 0.8 : 0.7;
  if (best.score < need) return null;
  const { keys, rank, ...place } = best;
  // The same name in several districts: don't claim one district.
  // A place named after its district (Madurai in Madurai district) is the city, so it wins the tie.
  const districts = new Set(ties.map((p) => p.district).filter(Boolean));
  const hq = ties.find((p) => p.district && p.keys.includes(compact(p.district)));
  if (districts.size > 1 && hq) Object.assign(place, { ta: hq.ta, en: hq.en, district: hq.district, kind: hq.kind, block: hq.block });
  else if (districts.size > 1) { place.district = null; place.districts = [...districts]; }
  return place;
}

/**
 * The listed place with exactly this name (Tamil or English, compared by sound), in `district` when
 * given. Used when a ticket is filed, to know which local body it belongs to. Null when not unique.
 */
function findPlace(name, district = null) {
  if (!name || !keyFn) return null;
  const k = compact(name);
  const hits = PLACES.filter((p) => p.keys.includes(k) && (!district || p.district === district));
  if (!hits.length) return null;
  const hq = hits.find((p) => p.district && p.keys.includes(compact(p.district)));
  if (hits.length > 1 && !hq && new Set(hits.map((p) => p.district)).size > 1) return null;
  const { keys, ...place } = hq || hits[0];
  return place;
}

/** Every district on the list (for "which district?"). */
const districts = () => [...new Set(PLACES.map((p) => p.district).filter(Boolean))].sort();

/** The district that sounds most like what was said, from `options` (default: all districts). */
function matchDistrict(heardPhrases, options = districts()) {
  let best = null;
  // "திருவள்ளூர் மாவட்டம்", "Tiruvallur district": try the whole answer and each word in it.
  const words = heardPhrases.filter(Boolean).flatMap((h) => [h, ...h.split(/[\s,.]+/)]);
  for (const h of words.filter((w) => w && !/^(district|maavattam|mavattam|மாவட்டம்|மாவட்டத்துல|மாவட்டம்தான்)$/i.test(w))) {
    for (const d of options) {
      const score = similarity(h, compact(d));
      if (!best || score > best.score) best = { district: d, score };
    }
  }
  return best && best.score >= 0.7 ? best.district : null;
}

module.exports = { load, matchPlace, findPlace, matchDistrict, districts, parseCsv, similarity, count: () => PLACES.length };
