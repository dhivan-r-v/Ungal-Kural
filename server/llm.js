'use strict';
// Optional AI extractor: only used when LLM_API_KEY is set. Calls the Claude Messages API with
// plain fetch (no SDK dependency) and a 4-second timeout. Any failure returns null, and the
// caller keeps the rule-based result, so the app behaves exactly as in rules mode.
const { CATEGORIES } = require('./catalog');

const API_URL = 'https://api.anthropic.com/v1/messages';
const MODEL = 'claude-haiku-5-5';
const TIMEOUT_MS = 4000;

const enabled = () => Boolean(process.env.LLM_API_KEY);

const nullable = (type, extra = {}) => ({ anyOf: [{ type, ...extra }, { type: 'null' }] });

// Structured output: the response is guaranteed to match this JSON schema.
const SCHEMA = {
  type: 'object',
  properties: {
    category: nullable('string', { enum: Object.keys(CATEGORIES) }),
    ward: nullable('string'),
    panchayat: nullable('string'),
    landmark: nullable('string'),
    landmarkEn: nullable('string'),
    durationDays: nullable('integer'),
    urgency: { type: 'string', enum: ['normal', 'high'] },
    phone: nullable('string'),
  },
  required: ['category', 'ward', 'panchayat', 'landmark', 'landmarkEn', 'durationDays', 'urgency', 'phone'],
  additionalProperties: false,
};

const SYSTEM = `You extract civic complaint details for a Tamil Nadu complaint line.
Input is a speech-recognition transcript (up to 3 guesses) in Tamil script, Tanglish (Tamil in Latin letters) or English, plus what the app asked for.
You also get the details collected so far. Return only details said in this turn; use null for anything not said and for details that stay the same. Never guess.
- Corrections: if the citizen corrects an earlier detail ("no, it is one word", "அது ஒரு வார்த்தை", "தப்பு", "not X, Y"), return the corrected value for that field, even if the app asked for something else. Speech recognition often splits one Tamil place name into two words (உண்ணாமல கட for உண்ணாமலைக்கடை); when the citizen says it is one word, join it with the usual Tamil spelling.
- A correction is not an answer to the question asked: leave the asked-for field null unless it was also answered.
- category: water (drinking water / no supply / pipe), drainage (sewage, overflow), streetlight (street light, current pole), garbage, roads (potholes, road damage), pension (old-age/widow pension), other.
- ward: the ward number as digits only, e.g. "12". panchayat: a village panchayat name if given instead of a ward.
- landmark: the landmark exactly as the citizen said it, in their script. landmarkEn: a short English translation, e.g. "behind the temple".
- durationDays: how long the problem has lasted, in days (1 week = 7, 1 month = 30).
- urgency: "high" only for danger (fallen live wire, sewage entering homes, no water for days with children/elderly at risk); otherwise "normal".
- phone: a 10-digit Indian mobile number as digits only, if spoken.`;

/**
 * Extract fields from one turn. Returns an object shaped like SCHEMA, or null on any error,
 * timeout, refusal or truncated reply.
 */
async function extractWithAI(alternatives, expecting, draft = {}) {
  const known = ['category', 'ward', 'panchayat', 'landmark', 'durationDays', 'phone']
    .filter((f) => draft[f] != null && draft[f] !== '').map((f) => `${f}: ${draft[f]}`).join('; ');
  if (!enabled()) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'content-type': 'application/json',
        'x-api-key': process.env.LLM_API_KEY,
        'anthropic-version': '2026-10-21',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 1024,
        system: SYSTEM,
        output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
        messages: [{
          role: 'user',
          content: `Details so far: ${known || 'none'}\nApp asked for: ${expecting || 'the complaint (first turn)'}\nTranscript guesses:\n${alternatives.map((a, i) => `${i + 1}. ${a}`).join('\n')}`,
        }],
      }),
    });
    if (!res.ok) {
      console.warn(`[ai] HTTP ${res.status}; using rules`);
      return null;
    }
    const data = await res.json();
    if (data.stop_reason !== 'end_turn') {
      console.warn(`[ai] stop_reason ${data.stop_reason}; using rules`);
      return null;
    }
    const text = (data.content || []).find((b) => b.type === 'text');
    return text ? JSON.parse(text.text) : null;
  } catch (err) {
    console.warn(`[ai] ${err.name === 'AbortError' ? 'timed out after 4 s' : err.message}; using rules`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { enabled, extractWithAI, MODEL };
