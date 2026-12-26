import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compactWaterGrid} from '../src/water-grid.js';

test('Every city water cell survives compaction, including land and grid boundaries', () => {
  const file=readFileSync('public/scenes/core/water.bin');
  const source=new Int16Array(file.buffer,file.byteOffset,file.byteLength/2);
  const grid=compactWaterGrid(source);
  for (let i=0;i<source.length;i++) if (grid.get(i)!==source[i]) assert.fail('Changed water cell '+i);
  assert.ok(grid.bytes<source.byteLength);
  console.log(source.length,'water cells:',source.byteLength,'bytes to',grid.bytes);
});
