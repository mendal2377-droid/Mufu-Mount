// What a first visit downloads: the home page to the map being ready, then entering the city
// (Xinjiekou) and a landmark world; bytes over the wire (transferSize) and unpacked, by file.
//   MUFU_TEST_URL=https://mufu-mount.vercel.app/ node tools/perf/load-bytes.mjs
import { chromium } from "@playwright/test";
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const url = process.env.MUFU_TEST_URL || "https://mufu-mount.vercel.app/";
const t0 = Date.now();
await page.goto(url, { waitUntil: "domcontentloaded", timeout: 300000 });
await page.waitForFunction(() => window.__mufu?.city?.active !== undefined, null, { timeout: 600000 });
await page.evaluate(() => window.__mufu.city.atlas.ready);
const tHome = (Date.now() - t0) / 1000;
const snap = () => page.evaluate(() => performance.getEntriesByType("resource").map((r) => [r.name.replace(location.origin, ""), r.transferSize, r.decodedBodySize]));
const home = await snap();
const t1 = Date.now();
await page.evaluate(() => window.__mufu.city.enter("zifeng"));
await page.waitForFunction(() => window.__mufu.city.world?.id === "core" && window.__mufu.city.world.body, null, { timeout: 900000 });
await page.waitForFunction(() => { const w = window.__mufu.city.world; return w.traffic && w.people?.figures; }, null, { timeout: 120000 }).catch(() => {});
const tCity = (Date.now() - t1) / 1000;
const city = await snap();
const t2 = Date.now();
await page.evaluate(() => window.__mufu.city.enter("zhongshan"));
await page.waitForFunction(() => window.__mufu.city.world?.id === "zhongshan" && window.__mufu.city.world.body, null, { timeout: 900000 });
const tZs = (Date.now() - t2) / 1000;
const zs = await snap();
const sum = (a) => [a.reduce((s, r) => s + r[1], 0), a.reduce((s, r) => s + r[2], 0)];
const mb = (b) => (b / 1e6).toFixed(1);
const part = (from, to) => to.slice(from.length);
const show = (name, list, secs) => { const [t, d] = sum(list); console.log(`${name}: ${mb(t)} MB over the wire, ${mb(d)} MB unpacked, ${secs.toFixed(0)} s`);
  for (const r of [...list].sort((a, b) => b[1] - a[1]).slice(0, 10)) console.log(`   ${mb(r[1]).padStart(6)} MB (${mb(r[2])})  ${r[0].slice(0, 90)}`); };
show("home page to the map ready", home, tHome);
show("then into the city (Xinjiekou)", part(home, city), tCity);
show("then into the Zhongshan world", part(city, zs), tZs);
await browser.close();
