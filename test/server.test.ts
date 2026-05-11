import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import { parseCsv, stringifyCsv } from '../src/server.js';

test('parses basic CSV', () => {
  const r = parseCsv('a,b,c\n1,2,3');
  assert.deepEqual(r, [['a', 'b', 'c'], ['1', '2', '3']]);
});

test('handles double-quote escaping', () => {
  const r = parseCsv('"a,b","c""d"\n1,2');
  assert.deepEqual(r, [['a,b', 'c"d'], ['1', '2']]);
});

test('handles CRLF line endings', () => {
  const r = parseCsv('a,b\r\n1,2\r\n');
  assert.deepEqual(r, [['a', 'b'], ['1', '2']]);
});

test('header mode returns objects', () => {
  const r = parseCsv('name,age\nMukunda,30\nAlex,25', { header: true });
  assert.deepEqual(r, [
    { name: 'Mukunda', age: '30' },
    { name: 'Alex', age: '25' },
  ]);
});

test('custom delimiter', () => {
  const r = parseCsv('a;b;c\n1;2;3', { delimiter: ';' });
  assert.deepEqual(r, [['a', 'b', 'c'], ['1', '2', '3']]);
});

test('stringify arrays', () => {
  const s = stringifyCsv([['a', 'b'], ['1', '2']]);
  assert.equal(s, 'a,b\n1,2');
});

test('stringify objects emits header automatically', () => {
  const s = stringifyCsv([{ name: 'x', age: '1' }, { name: 'y', age: '2' }]);
  assert.equal(s, 'name,age\nx,1\ny,2');
});

test('stringify quotes fields with delimiter/quote/newline', () => {
  const s = stringifyCsv([['has,comma', 'has "quote"', 'has\nnewline']]);
  assert.match(s, /"has,comma"/);
  assert.match(s, /"has ""quote"""/);
  assert.match(s, /"has\nnewline"/);
});

test('round-trip preserves data', () => {
  const orig = [['hello', 'wor,ld'], ['"quoted"', 'line\nbreak']];
  const back = parseCsv(stringifyCsv(orig));
  assert.deepEqual(back, orig);
});
