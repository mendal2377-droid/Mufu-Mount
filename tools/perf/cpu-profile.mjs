// A CPU profile of walking in the city (Chrome's profiler over CDP), summarised by self time
// per function and per file. For readable names, profile an unminified build:
//   npx vite build --minify false --outDir ../dist-prof && npx vite preview --outDir ../dist-prof --port 4194
//   MUFU_TEST_URL=http://localhost:4194/ node tools/perf/cpu-profile.mjs [quality]
import { chromium } from "@playwright/test";
const quality = process.argv[2] || "balanced";
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
await page.addInitScript((q) => localStorage.setItem("mufu-quality", q), quality);
await page.goto(process.env.MUFU_TEST_URL || "http://127.0.0.1:5178/", { waitUntil: "domcontentloaded", timeout: 180000 });
await page.waitForFunction(() => window.__mufu?.city?.active !== undefined, null, { timeout: 300000 });
await page.evaluate(() => window.__mufu.city.atlas.ready);
await page.evaluate(() => window.__mufu.city.enter("zifeng"));
await page.waitForFunction(() => window.__mufu.city.world?.id === "core" && window.__mufu.city.world.body, null, { timeout: 600000 });
await page.waitForFunction(() => { const w = window.__mufu.city.world; return w.traffic && w.people?.figures; }, null, { timeout: 60000 }).catch(() => {});
await page.evaluate(() => { const m = window.__mufu, w = m.city.world; m.setClock(11, { sky: "clear", season: "summer" }); w.placeAt(w.spawn("xinjiekou")); });
await page.waitForTimeout(3000);
const cdp = await page.context().newCDPSession(page);
await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 500 });
await cdp.send("Profiler.start");
await page.keyboard.down("KeyW"); await page.waitForTimeout(6000); await page.keyboard.up("KeyW");
const { profile } = await cdp.send("Profiler.stop");
const byId = new Map(profile.nodes.map((n) => [n.id, n])), self = new Map(), files = new Map();
const dt = profile.timeDeltas, total = dt.reduce((a, b) => a + b, 0);
profile.samples.forEach((id, i) => { const n = byId.get(id), f = n.callFrame, key = `${f.functionName || "(anon)"} ${f.url.split("/").pop()}:${f.lineNumber + 1}`;
  self.set(key, (self.get(key) || 0) + dt[i]); const file = f.url.split("/").pop() || f.functionName; files.set(file, (files.get(file) || 0) + dt[i]); });
const top = (m, k) => [...m].sort((a, b) => b[1] - a[1]).slice(0, k).map(([n, t]) => `${(t / total * 100).toFixed(1)}%  ${n}`);
console.log(`total ${(total / 1e6).toFixed(1)} s sampled`);
console.log("BY FILE\n" + top(files, 18).join("\n"));
console.log("BY FUNCTION\n" + top(self, 35).join("\n"));
await browser.close();
