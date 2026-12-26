import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {POSTCARDS, clockText} from '../src/postcards.js';
import {ARRIVAL, titleCase} from '../src/arrival-cards.js';

const places = JSON.parse(fs.readFileSync('public/city/nanjing.json', 'utf8')).landmarks.map((l) => l.id);
const spawns = (world) => JSON.parse(fs.readFileSync(`public/scenes/${world}/scene.json`, 'utf8')).spawns;

test('Postcard views: unique ids, each for a place on the map, each at a spawn its world has', () => {
  assert.equal(new Set(POSTCARDS.map((p) => p.id)).size, POSTCARDS.length);
  for (const pc of POSTCARDS) {
    assert.ok(places.includes(pc.place), `${pc.id}: place ${pc.place}`);
    assert.ok(pc.title && pc.title.length < 40, `${pc.id}: title`);
    for (const [world, spec] of Object.entries(pc.at)) {
      if (typeof spec === 'string') assert.ok(spawns(world)[spec], `${pc.id}: ${world} spawn ${spec}`);
      else assert.ok(Array.isArray(spec.at) && Array.isArray(spec.look), `${pc.id}: ${world} point`);
    }
  }
});

test('Postcard views: two or three a place for the places walked in (the Mausoleum five)', () => {
  const by = {};
  for (const pc of POSTCARDS) by[pc.place] = (by[pc.place] || 0) + 1;
  for (const [place, n] of Object.entries(by)) assert.ok(n >= 1 && n <= (place === 'zhongshan' ? 5 : 3), `${place}: ${n}`);
  // The views from the air (the Nanjing Eye, the Third Yangtze Bridge) have none.
  assert.equal(by.eye, undefined); assert.equal(by.third, undefined);
});

test('Arrival cards: one for every place on the map; titles in title case', () => {
  for (const p of places) assert.ok(ARRIVAL[p]?.when && ARRIVAL[p]?.line, p);
  assert.equal(titleCase('Zhongshan mausoleum'), 'Zhongshan Mausoleum');
  assert.equal(titleCase('Gulou, below the tower of Zifeng'), 'Gulou, Below the Tower of Zifeng');
});

test('Postcard clock: 12-hour, am and pm', () => {
  assert.equal(clockText(9.5), '9:30 am');
  assert.equal(clockText(0), '12:00 am');
  assert.equal(clockText(12), '12:00 pm');
  assert.equal(clockText(18.8), '6:48 pm');
});

test('A session-only picture stays available without promising a durable save', async () => {
  const {createAlbumStore} = await import('../src/postcards.js');
  const album = createAlbumStore();
  const card = {id:'test', image:new Blob(['picture'])};
  assert.equal(await album.put(card), false);
  assert.deepEqual(await album.list(), [card]);
  await album.clear();
  assert.deepEqual(await album.list(), []);
});

test('A failed write after opening the database retains the new picture for download', async t => {
  const {createAlbumStore} = await import('../src/postcards.js');
  const old = globalThis.indexedDB;
  t.after(() => { if (old) globalThis.indexedDB = old; else delete globalThis.indexedDB; });
  globalThis.indexedDB = {open() {
    const req = {result:{transaction(){ throw new Error('Quota exceeded'); }}};
    queueMicrotask(() => req.onsuccess());
    return req;
  }};
  const album = createAlbumStore();
  assert.equal(await album.put({id:'gate', taken:1}),false);
  assert.equal(await album.put({id:'gate', taken:2}),false);
  assert.deepEqual(await album.list(),[{id:'gate',taken:2}]);
});
