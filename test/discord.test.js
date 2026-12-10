import assert from 'node:assert/strict';
import { test } from 'node:test';

import { postMessage } from '../src/discord.js';

const WEBHOOK = 'https://discord.com/api/webhooks/123/s3cr3t-Token_x';
const PAYLOAD = { embeds: [{ title: 'v1.2.3' }] };

const json = (status, body, headers) => new Response(JSON.stringify(body), { status, headers });

const fakeDiscord = (...answers) => {
  const requests = [];
  const waits = [];
  return {
    requests,
    waits,
    fetch: async (url, options) => {
      requests.push({ url: String(url), options });
      const answer = answers[Math.min(requests.length, answers.length) - 1];
      if (answer instanceof Error) throw answer;
      return answer.clone();
    },
    sleep: async (ms) => {
      waits.push(ms);
    },
  };
};

const failure = async (discord) => {
  try {
    await postMessage(WEBHOOK, PAYLOAD, discord);
  } catch (error) {
    assert.doesNotMatch(error.message, /s3cr3t/);
    return error.message;
  }
  return assert.fail('expected postMessage to fail');
};

test('posts the payload once and returns the message', async () => {
  const discord = fakeDiscord(json(200, { id: '42', channel_id: '7' }));
  assert.deepEqual(await postMessage(WEBHOOK, PAYLOAD, discord), { id: '42', channel_id: '7' });
  assert.equal(discord.requests.length, 1);
  const [{ url, options }] = discord.requests;
  assert.equal(url, `${WEBHOOK}?wait=true&with_components=true`);
  assert.equal(options.method, 'POST');
  assert.equal(options.redirect, 'error');
  assert.deepEqual(JSON.parse(options.body), PAYLOAD);
});

test('waits as long as Discord asks on 429, then posts again', async () => {
  const discord = fakeDiscord(json(429, { retry_after: 1.5 }), json(200, { id: '42' }));
  assert.equal((await postMessage(WEBHOOK, PAYLOAD, discord)).id, '42');
  assert.equal(discord.requests.length, 2);
  assert.deepEqual(discord.waits, [1500]);
});

test('reads the Retry-After header when the 429 body is not JSON', async () => {
  const limited = new Response('rate limited', { status: 429, headers: { 'Retry-After': '2' } });
  const discord = fakeDiscord(limited, json(200, { id: '42' }));
  await postMessage(WEBHOOK, PAYLOAD, discord);
  assert.deepEqual(discord.waits, [2000]);
});

test('gives up after three retries on 429', async () => {
  const discord = fakeDiscord(json(429, { retry_after: 1 }));
  assert.match(await failure(discord), /429/);
  assert.equal(discord.requests.length, 4);
});

test('does not wait for a rate limit longer than a minute', async () => {
  const discord = fakeDiscord(json(429, { retry_after: 600 }));
  assert.match(await failure(discord), /429/);
  assert.deepEqual(discord.waits, []);
});

test('reports the answer of Discord on 400', async () => {
  const discord = fakeDiscord(json(400, { embeds: ['description is too long'] }));
  assert.match(await failure(discord), /400.*description is too long/);
  assert.equal(discord.requests.length, 1);
});

for (const [name, answer] of [
  ['a 502', new Response('bad gateway', { status: 502 })],
  ['a timeout', new DOMException(`timeout on ${WEBHOOK}`, 'TimeoutError')],
  ['a network error', new TypeError(`fetch failed ${WEBHOOK}`)],
]) {
  test(`never posts again after ${name}, since the message may exist`, async () => {
    const discord = fakeDiscord(answer);
    assert.match(await failure(discord), /may have been posted/);
    assert.equal(discord.requests.length, 1);
  });
}

for (const url of [
  'https://evil.example/api/webhooks/123/token',
  'http://discord.com/api/webhooks/123/token',
  'https://discord.com.evil.example/api/webhooks/123/token',
  'https://discord.com/api/webhooks/123/token?thread_id=1',
  'https://discord.com/api/webhooks/123/token\n',
]) {
  test(`refuses ${JSON.stringify(url)}`, async () => {
    const discord = fakeDiscord(json(200, { id: '42' }));
    await assert.rejects(postMessage(url, PAYLOAD, discord), /not a Discord webhook URL/);
    assert.equal(discord.requests.length, 0);
  });
}
