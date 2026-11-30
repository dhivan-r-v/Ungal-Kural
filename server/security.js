'use strict';
// Officer sign-in, citizen ticket keys, rate limits and phone masking.
//
// Who can see what:
//   - Officers sign in with a PIN (OFFICER_PIN; the demo default is printed at start-up) and get an
//     HttpOnly session cookie. Only they can list tickets, change status, forward or redirect, and use
//     the demo controls. They see phone numbers masked in lists.
//   - A citizen's device gets a secret key for each ticket it files. With it, the device can read
//     that ticket (status, petition), answer "is it really fixed?" and mark it heard. Without the key
//     or an officer session, a ticket cannot be read, even by someone who guesses its number.
//   - A citizen on another device proves the ticket is theirs with its phone number and number.
const crypto = require('node:crypto');

const DEMO_PIN = '2468';
const PIN = process.env.OFFICER_PIN && process.env.OFFICER_PIN.trim() ? process.env.OFFICER_PIN.trim() : DEMO_PIN;
const usingDemoPin = PIN === DEMO_PIN;
const SESSION_MS = 8 * 60 * 60 * 1000;
const COOKIE = 'uk_officer';

const sessions = new Map(); // token → expiry

const newKey = () => crypto.randomBytes(16).toString('hex');
const hashKey = (key) => crypto.createHash('sha256').update(String(key)).digest('hex');

function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

function cookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function isOfficer(req) {
  const token = cookies(req)[COOKIE];
  const exp = token && sessions.get(token);
  if (!exp) return false;
  if (exp < Date.now()) { sessions.delete(token); return false; }
  return true;
}

function login(pin, res) {
  if (typeof pin !== 'string' || !safeEqual(pin.trim(), PIN)) return false;
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, Date.now() + SESSION_MS);
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_MS / 1000}`);
  return true;
}

function logout(req, res) {
  const token = cookies(req)[COOKIE];
  if (token) sessions.delete(token);
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`);
}

const forbidden = (message = 'officer sign-in required') => Object.assign(new Error(message), { status: 401, expose: true });

/** Express middleware: officers only. */
function officerOnly(req, _res, next) {
  if (!isOfficer(req)) return next(forbidden());
  next();
}

/** "98•••••201": enough for an officer to recognise a caller, not enough to copy. */
function maskPhone(phone) {
  const p = String(phone || '');
  return p.length >= 6 ? `${p.slice(0, 2)}${'•'.repeat(p.length - 5)}${p.slice(-3)}` : p ? '•••' : '';
}

/**
 * Fixed-window rate limiter per client address (and an optional extra key such as a phone number).
 * `limit(name, max, windowMs)` returns middleware; `hit(name, id, max, windowMs)` checks by hand.
 */
const windows = new Map();
function hit(name, id, max, windowMs) {
  const k = `${name}|${id}`;
  const t = Date.now();
  let w = windows.get(k);
  if (!w || w.reset < t) { w = { n: 0, reset: t + windowMs }; windows.set(k, w); }
  w.n += 1;
  if (windows.size > 50000) for (const [key, v] of windows) if (v.reset < t) windows.delete(key);
  return w.n <= max ? null : Math.ceil((w.reset - t) / 1000);
}
const clientId = (req) => req.ip || (req.socket && req.socket.remoteAddress) || 'unknown';
function limit(name, max, windowMs) {
  return (req, res, next) => {
    if (process.env.RATE_LIMITS === 'off') return next();
    const wait = hit(name, clientId(req), max, windowMs);
    if (wait == null) return next();
    res.setHeader('Retry-After', String(wait));
    next(Object.assign(new Error(`too many requests, try again in ${wait} s`), { status: 429, expose: true }));
  };
}

/** Basic hardening headers. The ticket key can be in a petition link, so no referrer is sent. */
function headers(_req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
  next();
}

module.exports = {
  DEMO_PIN, usingDemoPin, newKey, hashKey, safeEqual, isOfficer, login, logout, officerOnly, maskPhone,
  limit, hit, clientId, headers,
};
