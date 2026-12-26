import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stub } from './stub.mjs';

test('the stub is a game header pointing at the metadata right after it', () => {
  const metadata = Buffer.concat([Buffer.from('BLITMETA'), Buffer.from([3, 0]), Buffer.from('abc')]);
  const file = stub(metadata);
  assert.equal(file.subarray(0, 4).toString(), 'BLIT');
  assert.equal(file.readUInt32LE(16), 28); // end, where the OS looks for BLITMETA
  assert.equal(file.subarray(28).toString(), metadata.toString());
});

test('anything but a metadata file is refused', () => {
  assert.throws(() => stub(Buffer.from('not metadata')));
});
