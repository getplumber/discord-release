import assert from 'node:assert/strict';
import { test } from 'node:test';

import { run } from '../src/main.js';

const WEBHOOK = 'https://discord.com/api/webhooks/123/token';

const fakeCore = (inputs) => {
  const calls = { secrets: [], notices: [], outputs: {}, logs: [] };
  return {
    calls,
    getInput: (name) => inputs[name] ?? '',
    setSecret: (value) => calls.secrets.push(value),
    notice: (message) => calls.notices.push(message),
    info: (message) => calls.logs.push(message),
    setOutput: (name, value) => {
      calls.outputs[name] = value;
    },
  };
};

const inputs = {
  version: '1.2.3',
  notes: '* one',
  'webhook-url': WEBHOOK,
  'role-id': '99',
  repository: 'getplumber/plumber',
  'docker-image': 'getplumber/plumber',
};

test('passes every input to the message and outputs its id', async () => {
  const core = fakeCore(inputs);
  const posts = [];
  await run(core, async (url, payload) => {
    posts.push({ url, payload });
    return { id: '42', channel_id: '7' };
  });
  assert.equal(posts.length, 1);
  assert.equal(posts[0].url, WEBHOOK);
  assert.equal(posts[0].payload.content, '<@&99> v1.2.3');
  assert.equal(posts[0].payload.embeds[0].footer.text, 'getplumber/plumber');
  assert.equal(posts[0].payload.components[0].components.length, 2);
  assert.deepEqual(core.calls.secrets, [WEBHOOK]);
  assert.deepEqual(core.calls.outputs, { 'message-id': '42' });
  assert.doesNotMatch(core.calls.logs.join('\n'), /webhooks/);
});

test('skips with a notice when there is no webhook', async () => {
  const core = fakeCore({ ...inputs, 'webhook-url': '' });
  await run(core, async () => assert.fail('must not post'));
  assert.equal(core.calls.notices.length, 1);
  assert.deepEqual(core.calls.outputs, {});
});

test('still rejects bad inputs when there is no webhook', async () => {
  const core = fakeCore({ ...inputs, version: 'v1.2.3', 'webhook-url': '' });
  await assert.rejects(run(core, async () => assert.fail('must not post')), /invalid version/);
});
