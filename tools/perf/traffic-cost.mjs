// The traffic update's cost at Xinjiekou at 8:30, culling off and on, 100 updates each.
//   MUFU_TEST_URL=http://localhost:4191/ node tools/perf/traffic-cost.mjs
import { chromium } from "@playwright/test";
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"] });
const page = await browser.newPage({ viewport: { width: 1100, height: 700 } });
await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
await page.goto(process.env.MUFU_TEST_URL || "http://localhost:4191/", { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForFunction(() => window.__mufu?.city?.active !== undefined, null, { timeout: 180000 });
await page.evaluate(() => { window.__mufu.paused = true; window.__mufu.city.enter("zifeng"); });
await page.waitForFunction(() => window.__mufu.city.world?.id === "core" && window.__mufu.city.world.traffic, null, { timeout: 600000 });
const r = await page.evaluate(() => { const m = window.__mufu, w = m.city.world, tr = w.traffic; w.placeAt(w.spawn("xinjiekou")); m.setClock(8.5, { sky: "clear", season: "summer" }); m.step(300, .1);
  const v = { x: 0, z: -1 }, out = {}; let T = 5000;
  for (const [k, cull, view] of [["off", false, null], ["on", true, v], ["off2", false, null], ["on2", true, v]]) { tr.cull = cull; const ms = [];
    for (let i = 0; i < 100; i++) { const t0 = performance.now(); tr.update(T += .05, 8.5, m.camera.position, view); ms.push(performance.now() - t0); }
    ms.sort((a, b) => a - b); out[k] = { median: +ms[50].toFixed(2), p90: +ms[90].toFixed(2), cars: tr.stats.cars }; }
  return out; });
console.log(JSON.stringify(r));
await browser.close();
