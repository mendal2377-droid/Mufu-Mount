import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {density, PARK_DAY, STREET_DAY, SITE_CAP, atLens, NEAR} from '../src/world-people.js';
import {boatsOut, PEAK_BOATS, AVERAGE_DAY} from '../src/xuanwu-boats.js';
import {CALM} from '../src/world-traffic.js';

test('Xuanwu Lake walkers: 52,000 visits a day of 2 hours over the day curve, spread over the park paths, drawn calmer', () => {
  const km = 18.9, perKm = density('footway', 1, 16.5, km);
  const people = 52000 * 2 / PARK_DAY.reduce((a, b) => a + b, 0) / km * CALM.bike;
  assert.ok(Math.abs(perKm - people) < 1e-6);
  assert.ok(perKm > 150 && perKm < 220, `${perKm.toFixed(0)} a km at 16:30`);
  assert.equal(density('footway', 1, 3, km), 0, 'the park empty at 3 am');
  assert.ok(density('pedestrian', 0, 18.5, 0) === 3 * density('footway', 0, 18.5, 0), 'pedestrian streets three times the footways');
  assert.equal(Math.max(...STREET_DAY), 1);
});

test('Boats: none outside 9:00-17:00; at noon the average day\'s share of the 600, drawn calmer', () => {
  assert.equal(boatsOut(8), 0);
  assert.equal(boatsOut(17.5), 0);
  assert.equal(boatsOut(12), Math.round(PEAK_BOATS * AVERAGE_DAY * CALM.bike));
  assert.ok(boatsOut(9.25) < boatsOut(12), 'ramping up after opening');
});

test('The walkers\' file: footways, pedestrian streets, paths and steps; Xuanwu\'s park paths marked', () => {
  const data = JSON.parse(fs.readFileSync('public/scenes/core/paths.json', 'utf8'));
  assert.deepEqual(data.kinds, ['footway', 'pedestrian', 'path', 'steps']);
  assert.ok(data.ways.length > 2000 && data.ways.filter(w => w[1]).length > 100);
  for (const [k, park, flat] of data.ways) assert.ok(k >= 0 && k < 4 && (park === 0 || park === 1) && flat.length >= 4 && flat.every(Number.isFinite));
});

test('Landmark sites: their own visitors over their own ways, capped, by their own day', () => {
  const site = {visits: 8000, stay: 1.5, km: 4.8, day: 'park'};
  const busiest = PARK_DAY.indexOf(1) + .5;
  assert.ok(Math.abs(density('footway', 1, busiest, 0, site) - 8000 * 1.5 / PARK_DAY.reduce((a, b) => a + b, 0) / 4.8 * CALM.bike) < 1e-6);
  assert.equal(density('footway', 1, busiest, 0, {...site, km: 0.05}), SITE_CAP * CALM.bike, 'a short way is capped');
  assert.equal(density('footway', 1, busiest, 0, {...site, km: 0}), 0, 'a site with no way has no walkers');
  const fuzi = {visits: 57000, stay: 2, km: 5.3, day: 'street'};
  assert.ok(density('pedestrian', 1, 18.5, 0, fuzi) > density('pedestrian', 1, 10.5, 0, fuzi), 'Fuzimiao busiest in the evening');
});

test('Every landmark world has walkers\' ways and sites with their sources', () => {
  for (const id of ['zhongshan', 'north', 'oldsouth', 'palace', 'bridge', 'niushou', 'qixia']) {
    const data = JSON.parse(fs.readFileSync(`public/scenes/${id}/paths.json`, 'utf8'));
    assert.ok(data.sites.length >= 1 && data.sites.every(s => s.name && s.visits > 0 && s.stay > 0 && s.source), id);
    for (const [k, site, flat] of data.ways) assert.ok(k >= 0 && k < 4 && site >= 0 && site <= data.sites.length && flat.length >= 4 && flat.every(Number.isFinite), id);
    assert.ok(data.ways.some(w => w[1] > 0), `${id}: some ways inside a site`);
  }
});

test('Walkers at the lens: left out when nearer the camera than the visitor, up to 3 m; in first person only inside the head', () => {
  assert.equal(NEAR, 3);
  // Third person, the visitor 4.5 m ahead: a walker a metre from the lens is left out, one at 3.5 m drawn.
  assert.equal(atLens(1, 0, 4.5), true);
  assert.equal(atLens(0, 3.2, 4.5), true);
  assert.equal(atLens(0, 3.5, 4.5), false);
  // A camera pulled in close (2 m from the visitor): only nearer than the visitor (plus 0.3 m).
  assert.equal(atLens(2.2, 0, 2), true);
  assert.equal(atLens(2.4, 0, 2), false);
  // First person (the lens at the visitor): only a walker inside the visitor's own head.
  assert.equal(atLens(.2, .1, 0), true);
  assert.equal(atLens(.5, 0, 0), false);
});
