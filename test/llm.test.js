'use strict';
// AI mode without a real key: fetch is replaced by a fake, so these tests are free and offline.
const test = require('node:test');
const assert = require('node:assert/strict');
const llm = require('../server/llm');
const x = require('../server/extract');

const realFetch = global.fetch;
const FIELDS = {
  category: 'water', ward: '12', panchayat: null, landmark: 'கோவில் பின்னாடி', landmarkEn: 'behind the temple',
  durationDays: 21, urgency: 'normal', phone: null,
};
const reply = (body, status = 200) => async () => ({ ok: status < 300, status, json: async () => body });

test.afterEach(() => { global.fetch = realFetch; delete process.env.LLM_API_KEY; });

test('No key: AI mode is off and nothing is called', async () => {
  global.fetch = () => { throw new Error('should not be called'); };
  assert.equal(llm.enabled(), false);
  assert.equal(await llm.extractWithAI(['thanni varala'], null), null);
});

test('With a key: sends model, headers and JSON schema, returns the parsed fields', async () => {
  process.env.LLM_API_KEY = 'test-key';
  let sent;
  global.fetch = async (url, opts) => {
    sent = { url, opts, body: JSON.parse(opts.body) };
    return reply({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify(FIELDS) }] })();
  };
  assert.deepEqual(await llm.extractWithAI(['engal theruvil thanni varala'], null), FIELDS);
  assert.equal(sent.url, 'https://api.anthropic.com/v1/messages');
  assert.equal(sent.opts.headers['x-api-key'], 'test-key');
  assert.equal(sent.body.model, 'claude-haiku-5-5');
  assert.equal(sent.body.output_config.format.type, 'json_schema');
  assert.ok(sent.opts.signal, 'request has an abort signal for the 4-second timeout');
});

for (const [why, fake] of [
  ['HTTP error', reply({ error: 'overloaded' }, 529)],
  ['refusal', reply({ stop_reason: 'refusal', content: [] })],
  ['truncated reply', reply({ stop_reason: 'max_tokens', content: [{ type: 'text', text: '{"category":' }] })],
  ['network failure', async () => { throw new TypeError('fetch failed'); }],
  ['timeout', async () => { throw Object.assign(new Error('aborted'), { name: 'AbortError' }); }],
]) {
  test(`Falls back to rules on ${why}`, async () => {
    process.env.LLM_API_KEY = 'test-key';
    global.fetch = fake;
    const warn = console.warn;
    console.warn = () => {};
    try { assert.equal(await llm.extractWithAI(['thanni varala'], null), null); } finally { console.warn = warn; }
  });
}

test('AI fields override the rules for that turn; rules still fill the rest', () => {
  const { draft } = x.parseTurn({
    alternatives: ['romba naala problem, phone 9876543210'],
    ai: { category: 'drainage', ward: '7', landmark: null },
  });
  assert.equal(draft.category, 'drainage');
  assert.equal(draft.ward, '7');
  assert.equal(draft.phone, '9876543210');
});
