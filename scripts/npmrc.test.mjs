// npm supply-chain rule of this repository (chili-platform #199).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// npm reads the .npmrc next to the package.json, so each one needs its own.
for (const path of ['.npmrc', 'ci/npm/.npmrc']) {
  test(`${path} skips releases younger than 7 days`, () => {
    const lines = readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').split('\n');
    assert.ok(lines.includes('min-release-age=7'), `${path} has no min-release-age=7`);
  });
}
