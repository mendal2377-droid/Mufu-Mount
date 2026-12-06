import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {metroGraph, metroRide, nearestStation, toXZ, busTrip} from '../src/atlas-map.js';

const transit = JSON.parse(readFileSync('public/scenes/core/transit.json', 'utf8'));
const g = metroGraph(transit);

test('The map frame: the core origin at nought, east positive, north negative z', () => {
  assert.deepEqual(toXZ([118.7838, 32.0418]).map(v => Math.round(v)), [0, -0]);
  const [x, z] = toXZ([118.7938, 32.0518]);
  assert.ok(x > 900 && x < 1000 && z < -1100 && z > -1110, `${x} ${z}`);
});

test('By metro: Xinjiekou to Gulou is two stops on Line 1', () => {
  const r = metroRide(g, '新街口', '鼓楼');
  assert.equal(r.legs.length, 1);
  assert.equal(r.legs[0].line.en, 'Metro Line 1');
  assert.equal(r.legs[0].stops, 2, JSON.stringify(r.legs.map(l => [l.from.en, l.to.en, l.stops])));
});

test('By metro: a ride that needs a change names the station of the change', () => {
  // Gulou (Line 1, Line 4) to Yunjin Lu (Line 2): change at Xinjiekou or by Line 4 and 2 elsewhere.
  const r = metroRide(g, '鼓楼', '云锦路');
  assert.ok(r && r.legs.length === 2, JSON.stringify(r?.legs.map(l => [l.line.en, l.from.en, l.to.en])));
  assert.equal(r.legs[0].to.name, r.legs[1].from.name);
  assert.notEqual(r.legs[0].line, r.legs[1].line);
});

test('The nearest station to Xinjiekou square is Xinjiekou', () => {
  const [x, z] = toXZ([118.7838, 32.0418]);
  assert.equal(nearestStation(g, x, z).name, '新街口');
});

test('Bus trips: one line, the right way, its stops and walks; none where no line serves both ends', () => {
  // A line of four stops 400 m apart along x, in the transit file's frame (x, north).
  const line = {id: 'bus-t', kind: 'bus', en: 'Bus T', stops: [0, 400, 800, 1200].map((x, i) => ({en: `S${i}`, name: `S${i}`, at: [x, 0], s: x}))};
  const t = {lines: [line]};
  const to = (px, pz) => (x, z) => Math.hypot(px - x, pz - z);
  const fwd = busTrip(t, 10, 0, to(1190, 0));
  assert.equal(fwd.run, 0); assert.equal(fwd.from.en, 'S0'); assert.equal(fwd.to.en, 'S3'); assert.equal(fwd.stops, 3); assert.equal(fwd.end.en, 'S3');
  assert.ok(Math.abs(fwd.seconds - (1200 / 5 + 3 * 12 + 20 / 1.3)) < 1e-6);
  const back = busTrip(t, 1190, 0, to(10, 0));
  assert.equal(back.run, 1); assert.equal(back.from.en, 'S3'); assert.equal(back.end.en, 'S0');
  assert.equal(busTrip(t, 10, 5000, to(1190, 0)), null, 'too far from any stop');
  // The real lines: from Gulou toward Xinjiekou there is a bus.
  const real = JSON.parse(readFileSync('public/scenes/core/transit.json', 'utf8'));
  const gulou = real.lines.find((l) => l.id === 'bus-34').stops.find((q) => q.name === '鼓楼医院');
  const trip = busTrip(real, gulou.at[0], -gulou.at[1], to(-460, -150));
  assert.ok(trip && trip.line.kind === 'bus' && trip.stops >= 1, JSON.stringify(trip && {line: trip.line.id, from: trip.from.en, to: trip.to.en}));
});
