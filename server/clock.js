'use strict';
// Demo clock: real time plus a stored offset, so "Skip 7 days" never rewrites ticket data.
const { db } = require('./db');
const { DAY_MS } = require('./catalog');

const readOffset = () => {
  const row = db.prepare("SELECT value FROM meta WHERE key = 'clock_offset'").get();
  return row ? Number(row.value) || 0 : 0;
};

let offset = readOffset();

const now = () => Date.now() + offset;

function skipDays(days) {
  offset += days * DAY_MS;
  db.prepare(`INSERT INTO meta (key, value) VALUES ('clock_offset', ?)
              ON CONFLICT (key) DO UPDATE SET value = excluded.value`).run(String(offset));
  return now();
}

function reset() {
  offset = 0;
  db.prepare("DELETE FROM meta WHERE key = 'clock_offset'").run();
}

module.exports = { now, skipDays, reset };
