import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BEACON_URL, Consent, KEY } from './consent.js';

const DAY = 24 * 60 * 60 * 1000;

function setup({ stored = null, hostname = 'chilichip.eu', now = 1_000 * DAY } = {}) {
  const data = new Map(stored ? [[KEY, stored]] : []);
  const loaded = [];
  let reloads = 0;
  const consent = new Consent({
    hostname,
    storage: { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) },
    now: () => now,
    load: (url, token) => loaded.push({ url, token }),
    reload: () => reloads++,
  });
  return { consent, data, loaded, reloads: () => reloads };
}
const saved = (choice, at) => JSON.stringify({ choice, at });

test('a new visitor is asked and nothing loads', () => {
  const { consent, loaded } = setup();
  assert.equal(consent.start(), true);
  assert.equal(loaded.length, 0);
});

test('a yes loads the script once and is remembered', () => {
  const { consent, data, loaded } = setup();
  consent.start();
  consent.allow();
  consent.allow();
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].url, BEACON_URL);
  const next = setup({ stored: data.get(KEY) });
  assert.equal(next.consent.start(), false);
  assert.equal(next.loaded.length, 1);
});

test('a no loads nothing and is remembered', () => {
  const { consent, data, loaded, reloads } = setup();
  consent.start();
  consent.refuse();
  assert.equal(loaded.length + reloads(), 0);
  const next = setup({ stored: data.get(KEY) });
  assert.equal(next.consent.start(), false);
  assert.equal(next.consent.choice, 'refused');
  assert.equal(next.loaded.length, 0);
});

test('taking back a yes reloads the page, because a running script cannot be stopped', () => {
  const { consent, reloads } = setup();
  consent.start();
  consent.allow();
  consent.refuse();
  assert.equal(reloads(), 1);
});

test('an old, broken or unknown stored choice means: ask again, load nothing', () => {
  for (const stored of [saved('allowed', 816 * DAY), '{nope', saved('maybe', 1_000 * DAY)]) {
    const { consent, loaded } = setup({ stored });
    assert.equal(consent.start(), true, stored);
    assert.equal(loaded.length, 0);
  }
});

test('previews and localhost neither ask nor count', () => {
  const { consent, loaded } = setup({ hostname: 'localhost', stored: saved('allowed', 1_000 * DAY) });
  assert.equal(consent.start(), false);
  consent.allow();
  assert.equal(loaded.length, 0);
});

test('blocked storage does not break the page', () => {
  const blocked = () => { throw new Error('blocked'); };
  const loaded = [];
  const consent = new Consent({
    hostname: 'chilichip.eu', storage: { getItem: blocked, setItem: blocked }, load: () => loaded.push(1), reload() {},
  });
  assert.equal(consent.start(), true);
  consent.allow();
  assert.equal(loaded.length, 1);
});
