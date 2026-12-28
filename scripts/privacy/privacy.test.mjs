import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

// Cloudflare adds its Web Analytics beacon to the site, so visitors must be told (#48).
const root = new URL('../../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

test('the privacy page says what the visit statistics collect', async () => {
  const page = await read('content/privacy/index.md');
  for (const text of ['Cloudflare Web Analytics', 'no cookies', 'without its query string', 'six months', 'data controller', 'only after you choose **Allow**', 'your consent']) {
    assert.ok(page.includes(text), `missing: ${text}`);
  }
});

test('the footer links the privacy page', async () => {
  const menus = await read('config/_default/menus.en.toml');
  const footer = menus.split('[[footer]]').slice(1);
  assert.ok(footer.some((entry) => entry.includes('pageRef = "privacy"')));
});
