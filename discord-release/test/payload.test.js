import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildPayload } from '../src/payload.js';

const COMPARE = 'https://github.com/getplumber/plumber/compare/v0.7.23...v0.7.24';
const CUT_NOTICE = '_The notes are cut here: the full list is in the changelog._';
const NOTES = `## [0.7.24](${COMPARE}) (2026-11-28)


### ✨ Features

* **github:** send fewer requests ([53c5406](https://github.com/getplumber/plumber/commit/53c5406))


### 🐛 Bug Fixes

* **platform:** a "quoted" subject with @everyone and <@&1> and a \\ backslash

`;

const build = (overrides = {}) =>
  buildPayload({
    version: '0.7.24',
    notes: NOTES,
    repository: 'getplumber/plumber',
    dockerImage: 'getplumber/plumber',
    now: new Date('2026-11-28T10:00:00Z'),
    ...overrides,
  });

const longNotes = (count) =>
  Array.from({ length: count }, (_, i) => `* **scope:** fix number ${i} ([abc${i}](https://example.com/${i}))`).join('\n');

test('builds the whole message', () => {
  assert.deepEqual(build(), {
    allowed_mentions: { parse: [], roles: [] },
    embeds: [
      {
        title: 'v0.7.24',
        url: 'https://github.com/getplumber/plumber/releases/tag/v0.7.24',
        description: [
          '### ✨ Features',
          '',
          '- **github:** send fewer requests ([53c5406](https://github.com/getplumber/plumber/commit/53c5406))',
          '',
          '### 🐛 Bug Fixes',
          '',
          '- **platform:** a "quoted" subject with @everyone and <@&1> and a \\ backslash',
        ].join('\n'),
        color: 3447003,
        footer: { text: 'getplumber/plumber' },
        timestamp: '2026-11-28T10:00:00.000Z',
      },
    ],
    components: [
      {
        type: 1,
        components: [
          { type: 2, style: 5, label: 'Changelog', url: COMPARE },
          {
            type: 2,
            style: 5,
            label: 'Docker Hub',
            url: 'https://hub.docker.com/r/getplumber/plumber/tags?name=0.7.24',
          },
        ],
      },
    ],
  });
});

test('pings the given role and nothing else', () => {
  const payload = build({ roleId: '123456789012345678' });
  assert.equal(payload.content, '<@&123456789012345678> v0.7.24');
  assert.deepEqual(payload.allowed_mentions, { parse: [], roles: ['123456789012345678'] });
});

test('has no Docker Hub button without an image', () => {
  const labels = build({ dockerImage: '' }).components[0].components.map((button) => button.label);
  assert.deepEqual(labels, ['Changelog']);
});

for (const [name, notes] of [
  ['no version heading', '### Changes\n\n* one'],
  ['a compare link to another host', '## [0.7.24](https://evil.example/compare/a...b) (2026-01-01)\n\n* one'],
]) {
  test(`links the changelog button to the release page with ${name}`, () => {
    const payload = build({ notes });
    assert.equal(payload.components[0].components[0].url, payload.embeds[0].url);
    assert.doesNotMatch(JSON.stringify(payload), /evil\.example/);
  });
}

for (const count of [200, 10_000]) {
  test(`cuts ${count} entries on a line boundary`, () => {
    const notes = longNotes(count);
    const { description } = build({ notes }).embeds[0];
    assert.ok(description.length <= 4096, `${description.length} characters`);
    assert.ok(description.endsWith(`\n\n${CUT_NOTICE}`));
    const kept = description.slice(0, -CUT_NOTICE.length).trimEnd().split('\n');
    assert.ok(kept.length > 10);
    assert.deepEqual(kept, notes.replaceAll('* **', '- **').split('\n').slice(0, kept.length));
  });
}

test('keeps notes that fill the limit exactly, and cuts one character more', () => {
  assert.equal(build({ notes: 'a'.repeat(4096) }).embeds[0].description, 'a'.repeat(4096));
  assert.equal(build({ notes: 'a'.repeat(4097) }).embeds[0].description, CUT_NOTICE);
});

for (const [name, overrides, message] of [
  ['a version with a leading v', { version: 'v0.7.24' }, /invalid version/],
  ['a role that is not an id', { roleId: '@everyone' }, /invalid role-id/],
  ['a repository that is a URL', { repository: 'https://evil.example/x/y' }, /invalid repository/],
  ['an image with a tag', { dockerImage: 'getplumber/plumber:latest' }, /invalid docker-image/],
]) {
  test(`rejects ${name}`, () => {
    assert.throws(() => build(overrides), message);
  });
}
