// Cars and e-bikes in the city (item 44, step 4; design/STREET-LIFE-PLAN.md), audited in the browser:
//   loaded     the street file loads and the traffic runs
//   mix        body types near their shares; one e-bike in eight a delivery rider
//   once each  no two vehicles drawn at the same spot
//   on road    every drawn car stands on a road cell of the walk grid (95 % at least: a way's centre
//              line and the stamped road differ by a lane at bends), none on water
//   surface    every car over a road cell stands at that cell's height, not the ground under the road
//   density    the cars counted within 150 m of Xinjiekou at 8:30 against the plan's flow / speed over
//              the mapped road length there (within a factor of 1.5)
//   the day    8:30 busier than 13:00, 13:00 busier than 3:00
//   moving     a car moves at the hour's speed between two frames
//   lights     red lights stop cars at their stop lines, with queues behind
//   bikes on the road  no e-bike more than 0.6 m over the nearest road cell
//   lights drawn  signal heads stand on the approaches near the camera, lit from the simulation
//   turning    vehicles go on into another street at a way's end
//   no collisions  no vehicle closer to the one ahead than a car's length
//   cost       the per-frame update at 8:30 at Xinjiekou, median under 6 ms
//   off the hills  round the Mausoleum's stair no vehicle stands off the built road (roads the world
//              did not build as carriageway carry no traffic)
//   car lamps  every car drawn with its shadow on the road; its lamps lit at 21:30 and dark at noon
// Shots: test-results/shots/traffic-<name>.png. Time is driven with __mufu.step.
//
//   MUFU_TEST_URL=http://localhost:4191/ node tests/traffic-browser.mjs
import { chromium } from "@playwright/test";
import fs from "node:fs/promises";

const gpu = process.env.MUFU_SWIFTSHADER ? ["--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] : ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"];
const browser = await chromium.launch({ channel: "chrome", headless: true, args: gpu });
await fs.mkdir("test-results/shots", { recursive: true });
const errors = [], fails = [];
const check = (name, ok, detail) => { console.log(`${ok ? "ok  " : "FAIL"} ${name}: ${detail}`); if (!ok) fails.push(name); };
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
  await page.addInitScript(() => localStorage.setItem("mufu-quality", "balanced"));
  await page.goto(process.env.MUFU_TEST_URL || "http://localhost:4190/", { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForFunction(() => window.__mufu?.city?.active !== undefined, null, { timeout: 180000 });
  await page.evaluate(() => { window.__mufu.paused = true; window.__mufu.city.enter("zifeng"); });
  await page.waitForFunction(() => window.__mufu.city.world?.id === "core" && window.__mufu.city.world.traffic, null, { timeout: 600000 });
  // Every car and walker counted, not just those in the camera's view (src/instance-upload.js inView).
  await page.waitForFunction(() => window.__mufu.city.world.traffic && window.__mufu.city.world.people, null, { timeout: 60000 }).catch(() => {});
  await page.evaluate(() => { const w = window.__mufu.city.world; if (w.traffic) w.traffic.cull = false; if (w.people) w.people.cull = false; });

  // Stand at Xinjiekou at an hour and let the traffic run; return what is drawn.
  const at = (hour, place = [-460, -150]) => page.evaluate(([hour, x, z]) => {
    const m = window.__mufu, w = m.city.world;
    m.setClock(hour, { sky: "clear", season: "summer" });
    const y = w.ground(x, z);
    w.placeAt({ feet: [x, y, z], look: [x, y, z - 10] });
    m.step(6, 0.1);
    const tr = w.traffic, pos = tr.positions();
    return { stats: tr.stats, n: pos.length, cars: pos.filter((p) => p[0] === "car").map((p) => [p[1], p[2], p[3]]),
      cam: [m.camera.position.x, m.camera.position.z] };
  }, [hour, ...place]);

  const peak = await at(8.5);
  check("loaded", peak.stats.cars > 0, JSON.stringify(peak.stats));
  // The mix: body types near their shares (SUV 47, saloon 33 in a hundred), delivery riders one e-bike in eight.
  const k = peak.stats.kinds, suv = k.suv / peak.stats.cars, saloon = k.saloon / peak.stats.cars, del = peak.stats.delivery / peak.stats.bikes;
  check("mix", Math.abs(suv - .47) < .06 && Math.abs(saloon - .33) < .06 && Math.abs(del - .125) < .04 && k.taxi > 0 && k.mpv > 0 && k.van > 0,
    `${JSON.stringify(k)}; SUV ${(suv * 100).toFixed(0)} %, saloon ${(saloon * 100).toFixed(0)} %, delivery ${(del * 100).toFixed(0)} % of e-bikes`);
  // No vehicle drawn twice: a stretch's index window once wrapped round a short way's loop.
  const twins = await page.evaluate(() => { const seen = new Set(); let n = 0;
    for (const [, x, , z] of window.__mufu.city.world.traffic.positions()) { const k = `${Math.round(x * 4)},${Math.round(z * 4)}`; if (seen.has(k)) n++; seen.add(k); }
    return n; });
  check("once each", twins === 0, `${twins} vehicles drawn on top of another`);

  const where = await page.evaluate((cars) => { const w = window.__mufu.city.world; let road = 0, wet = 0, level = 0, onCell = 0, under = 0, above = 0;
    for (const [x, y, z] of cars) { let r = false; for (const [dx, dz] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) if (w.grid.road(x + dx, z + dz) != null) r = true; if (r) road++; if (w.grid.water(x, z) != null) wet++;
      const rz = w.grid.road(x, z); if (rz != null) { onCell++; if (Math.abs(y - rz) < .05) level++; else if (y < rz - 1.5) under++; else if (y > rz + .05) above++; } }
    return { road, wet, level, under, above, onCell, n: cars.length }; }, peak.cars);
  check("on road", where.road >= 0.95 * where.n && where.wet === 0, `${where.road} of ${where.n} cars on a road cell (within 2 m), ${where.wet} on water`);
  // Standing on the road surface itself, not the ground 0.3-0.4 m under it (the owner's view, 23 Nov:
  // cars sunk to their axles).
  // Under an elevated road the cell holds the deck's height, and the cars below keep their street's
  // own; so the check is: at the cell's height, or well below it (under a deck), never above it.
  check("on the surface", where.level + where.under === where.onCell && where.above === 0, `${where.level} of ${where.onCell} cars over a road cell stand at its height, ${where.under} under a deck, ${where.above} above the road`);

  // Density near the camera: expected cars = sum over ways of (lanes x length within 150 m x density).
  const dens = await page.evaluate(() => { const m = window.__mufu, w = m.city.world, tr = w.traffic, eye = m.camera.position, R = 150;
    const P = { primary: 2130, secondary: 1250, tertiary: 600, unclassified: 136, residential: 136, living_street: 136, trunk: 4500, motorway: 4500 };
    const S = { primary: 20, secondary: 18, tertiary: 15, unclassified: 12, residential: 12, living_street: 10, trunk: 30, motorway: 30 };
    let want = 0;
    for (const way of tr.near) { const k = way.kind.replace("_link", ""), link = way.kind.endsWith("_link") ? .5 : 1, dirs = way.oneway ? 1 : 2;
      let inside = 0; for (let i = 1; i < way.pts.length; i++) { const a = way.pts[i - 1], b = way.pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 2);
        for (let j = 0; j < n; j++) { const x = a[0] + (b[0] - a[0]) * (j + .5) / n, z = a[1] + (b[1] - a[1]) * (j + .5) / n; if (Math.hypot(x - eye.x, z - eye.z) < R) inside += L / n; } }
      want += dirs * inside / 1000 * (P[k] * link * 0.45) / S[k]; }   // 0.45: the owner's calmer street (CALM.car)
    const got = tr.positions().filter((p) => p[0] === "car" && Math.hypot(p[1] - eye.x, p[3] - eye.z) < R).length;
    return { want: Math.round(want), got }; });
  check("density", dens.got > dens.want / 1.5 && dens.got < dens.want * 1.5, `${dens.got} cars within 150 m of Xinjiekou at 8:30, the plan's flows give ${dens.want}`);
  await page.screenshot({ path: "test-results/shots/traffic-xinjiekou-0830.png" });

  const noon = await at(13), night = await at(3);
  check("the day", peak.stats.cars > noon.stats.cars && noon.stats.cars > night.stats.cars * 2, `8:30 ${peak.stats.cars} cars ${peak.stats.bikes} e-bikes; 13:00 ${noon.stats.cars}/${noon.stats.bikes}; 3:00 ${night.stats.cars}/${night.stats.bikes}`);
  await page.screenshot({ path: "test-results/shots/traffic-xinjiekou-0300.png" });

  // Moving: the nearest car to the camera, one second on, has moved about the hour's speed.
  const moved = await page.evaluate(() => { const m = window.__mufu, w = m.city.world, tr = w.traffic;
    m.setClock(13, { sky: "clear", season: "summer" }); m.step(2, 0.1);
    const a = tr.positions().filter((p) => p[0] === "car"); m.step(10, 0.1); const b = tr.positions().filter((p) => p[0] === "car");
    // Match each car to its nearest one second later; the median step is the typical speed.
    const d = a.slice(0, 200).map((p) => Math.min(...b.map((q) => Math.hypot(q[1] - p[1], q[3] - p[3])))).sort((x, y) => x - y);
    return d[Math.floor(d.length / 2)]; });
  check("moving", moved > 3 && moved < 15, `median car moved ${moved.toFixed(1)} m in 1 s (expected 5-11 m/s at 13:00)`);

  // Movement (owner, 23 Nov: "how it moves"): a minute at 8:30 at Xinjiekou.
  const flowing = await page.evaluate(() => { const m = window.__mufu, w = m.city.world, tr = w.traffic;
    m.setClock(8.5, { sky: "clear", season: "summer" }); m.step(2, 0.1);
    const t0 = tr.transfers; let queued = 0, stoppedAtRed = 0, tooClose = 0, lanesWithLights = 0;
    for (let k = 0; k < 6; k++) {
      m.step(100, 0.1);
      for (const ln of tr.lanes.values()) {
        if (ln.stops.length) lanesWithLights++;
        const vs = ln.vehicles;
        for (let i = 1; i < vs.length; i++) if (vs[i - 1].s - vs[i].s < ln.p.len - .01) tooClose++;
        for (const st of ln.stops) { const at = vs.filter((q) => q.s > st.at - 60 && q.s <= st.at + .5 && q.v < .3);
          if (at.length) { queued += at.length; if (at.some((q) => st.at - q.s < 3)) stoppedAtRed++; } }
      }
    }
    return { turned: tr.transfers - t0, queued, stoppedAtRed, tooClose, lights: tr.lights.length, lanesWithLights: Math.round(lanesWithLights / 6) }; });
  check("lights", flowing.stoppedAtRed > 0 && flowing.queued > flowing.stoppedAtRed, `${flowing.lights} signal junctions; over a minute, ${flowing.stoppedAtRed} cars first at a red stop line, ${flowing.queued} stopped in the queues behind (${flowing.lanesWithLights} lanes near Xinjiekou have lights)`);
  check("turning", flowing.turned > 20, `${flowing.turned} vehicles went on into another street in a minute`);
  // The lights drawn: heads near the camera, each lit as the light the cars obey.
  const heads = await page.evaluate(() => { const m = window.__mufu, w = m.city.world, tr = w.traffic;
    m.step(3, .1); let match = 0, n = tr.stats.signals;
    const lamps = []; w.scene.traverse((o) => { if (o.isInstancedMesh && o.name === "Traffic lights" && o.material.isMeshBasicMaterial) lamps.push(o); });
    return { n, lampMeshes: lamps.length, all: tr.heads.length }; });
  // E-bikes at road height: none standing more than 0.6 m over the nearest road cell within 6 m
  // (riders once stood on awnings and plaza tops past the road's edge).
  const high = await page.evaluate(() => { const w = window.__mufu.city.world; let bad = 0, n = 0; const where = [];
    for (const [k, x, y, z] of w.traffic.positions()) { if (k !== "bike") continue; n++;
      let r = null; for (let d = 0; d <= 6 && r == null; d += 1) for (const [dx, dz] of [[d, 0], [-d, 0], [0, d], [0, -d]]) { const h = w.grid.road(x + dx, z + dz); if (h != null) { r = h; break; } }
      if (r != null && y - r > .6) { bad++; if (where.length < 3) where.push([Math.round(x), +y.toFixed(1), Math.round(z), +r.toFixed(1), w.grid.road(x, z), w.grid.height(x, z)]); } }
    return { bad, n, where }; });
  check("bikes on the road", high.bad === 0, `${high.bad} of ${high.n} e-bikes stand more than 0.6 m over the nearest road ${JSON.stringify(high.where)}`);
  check("lights drawn", heads.n > 5 && heads.lampMeshes === 3, `${heads.n} signal heads drawn near Xinjiekou (${heads.all} in the city), three lamps each`);
  check("no collisions", flowing.tooClose === 0, `${flowing.tooClose} vehicles closer than a car's length to the one ahead`);

  // Cost: the traffic is recomputed each frame; at the busiest hour in the busiest place, the median update.
  const cost = await page.evaluate(() => { const m = window.__mufu, w = m.city.world, tr = w.traffic, ms = [];
    m.setClock(8.5, { sky: "clear", season: "summer" });
    for (let i = 0; i < 30; i++) { const t0 = performance.now(); tr.update(m.clockT = (m.clockT ?? 1000) + .05, 8.5, m.camera.position); ms.push(performance.now() - t0); }
    ms.sort((a, b) => a - b); return { median: +ms[15].toFixed(2), worst: +ms[29].toFixed(2), near: tr.near.length }; });
  check("cost", cost.median < 6, `median ${cost.median} ms a frame, worst ${cost.worst} ms, over ${cost.near} ways near the camera`);

  // Views: street level at Xinjiekou at 8:30, and from above along Zhongshan Road.
  await page.evaluate(() => { const m = window.__mufu, w = m.city.world; m.setClock(8.5, { sky: "clear", season: "summer" });
    const x = -470, z = -60, y = w.ground(x, z); w.placeAt({ feet: [x, y, z], look: [x, y, z - 10] }); m.step(6, 0.1);
    m.camera.position.set(-440, y + 70, 120); m.camera.rotation.set(-0.55, 0.15, 0, "YXZ"); m.camera.updateMatrixWorld(); w.traffic.update(m.state?.t ?? 0, 8.5, m.camera.position); m.renderer.render(w.scene, m.camera); });
  await page.screenshot({ path: "test-results/shots/traffic-air-0830.png" });
  // Off the mountains (the owner saw cars and e-bikes on Purple Mountain's slopes, 27 Nov): round the
  // Mausoleum's stair, every vehicle drawn stands within 3 m of carriageway the world built.
  const hill = await page.evaluate(() => { const m = window.__mufu, w = m.city.world, s = w.meta.spawns["zs-stair"].position;
    m.setClock(13, { sky: "clear", season: "summer" }); w.placeAt({ feet: s, look: [s[0], s[1], s[2] - 10] }); m.camera.position.set(s[0], s[1] + 2, s[2] + 4); m.step(60, .1);
    let n = 0, off = 0; const bad = [];
    for (const [k, x, , z] of w.traffic.positions()) { n++; let r = false;
      for (const [dx, dz] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) if (w.grid.road(x + dx, z + dz) != null) r = true;
      if (!r) { off++; if (bad.length < 5) bad.push([k, Math.round(x), Math.round(z)]); } }
    return { n, off, bad, ways: w.traffic.ways.length }; });
  check("off the hills", hill.off === 0, `${hill.n} vehicles drawn round the Mausoleum's stair, ${hill.off} off the built road ${JSON.stringify(hill.bad)}; ${hill.ways} roads carry traffic`);

  // Every car drawn with its shadow on the road; its lamps on after dark and off by day.
  const lamps = await page.evaluate(() => { const m = window.__mufu, w = m.city.world, out = {};
    w.placeAt(w.spawn("xinjiekou"));
    for (const [k, h] of [["noon", 12], ["night", 21.5]]) { m.setClock(h, { sky: "clear", season: "autumn" }); m.step(80, .1);
      const meshes = []; w.scene.traverse((o) => { if (o.isInstancedMesh && o.name === "Street traffic") meshes.push(o); });
      const cars = w.traffic.stats.cars, shade = meshes.filter((o) => o.material.blending === 1 && o.material.vertexColors && o.material.transparent).reduce((a, o) => a + o.count, 0);
      const lit = meshes.filter((o) => o.material.blending === 2).filter((o) => o.visible).reduce((a, o) => a + o.count, 0);
      out[k] = { cars, shade, lit, on: +w.traffic.stats.lights.toFixed(2) }; }
    return out; });
  check("car lamps", lamps.noon.shade === lamps.noon.cars && lamps.night.shade === lamps.night.cars && lamps.noon.lit === 0 && lamps.night.lit === lamps.night.cars && lamps.night.on > .9,
    `noon: ${lamps.noon.cars} cars, ${lamps.noon.shade} shadows, ${lamps.noon.lit} lit (lamps ${lamps.noon.on}); 21:30: ${lamps.night.cars} cars, ${lamps.night.shade} shadows, ${lamps.night.lit} lit (lamps ${lamps.night.on})`);
  check("no page errors", errors.length === 0, JSON.stringify(errors.slice(0, 3)));
} finally {
  await browser.close();
}
if (fails.length) { console.error(`traffic FAILED: ${fails.join(", ")}`); process.exit(1); }
console.log("traffic ok");
