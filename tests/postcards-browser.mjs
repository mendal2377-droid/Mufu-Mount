// Postcards and the album (design/EXPERIENCE-DESIGN.md, piece 3), audited in the browser with time
// driven by __mufu.step:
//   markers    the Zhongshan world shows its seven postcard views
//   reach      standing at the stair's view, it is the one within reach
//   postcard   P there keeps a postcard of "The 392 Steps" (a picture of 1200 x 860, over 30 kB)
//   retake     taking it again replaces it: still one
//   snapshot   P away from every view keeps a snapshot
//   album      the album counts 1 of the views, shows it, the 35 still to find, and the snapshot
// Shots: test-results/shots/postcard-steps.jpg, test-results/shots/album.png
//   MUFU_TEST_URL=http://localhost:4191/ node tests/postcards-browser.mjs
import { chromium } from "@playwright/test";
import fs from "node:fs/promises";
await fs.mkdir("test-results/shots", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
const errors = [], fails = [];
const check = (name, ok, detail) => { console.log(`${ok ? "ok  " : "FAIL"} ${name}: ${detail}`); if (!ok) fails.push(name); };
page.on("pageerror", (e) => errors.push(e.message));
await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
await page.addInitScript(() => localStorage.setItem("mufu-quality", "balanced"));
try {
  await page.goto(process.env.MUFU_TEST_URL || "http://localhost:4191/", { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForFunction(() => window.__mufu?.city?.active !== undefined, null, { timeout: 180000 });
  await page.evaluate(() => window.__mufu.city.albumStore.clear());
  await page.evaluate(() => { window.__mufu.paused = true; window.__mufu.city.enter("zhongshan"); });
  await page.waitForFunction(() => window.__mufu.city.world?.id === "zhongshan" && window.__mufu.city.world.postcards, null, { timeout: 600000 });
  const markers = await page.evaluate(() => window.__mufu.city.world.postcards.views.map((v) => v.pc.id));
  check("markers", markers.length === 7, JSON.stringify(markers));

  const reach = await page.evaluate(() => { const m = window.__mufu, w = m.city.world; m.setClock(10, { sky: "clear", season: "autumn" }); w.placeAt(w.spawn("stair")); m.step(30, .1); return m.city.nearView?.pc.id || null; });
  check("reach", reach === "zs-steps", `within reach at the stair: ${reach}`);

  const take = () => page.evaluate(async () => { const r = await window.__mufu.city.postcard(); if (!r) return null;
    const bmp = await createImageBitmap(r.image); return { id: r.id, snap: r.snap, title: r.title, bytes: r.image.size, w: bmp.width, h: bmp.height }; });
  const pc = await take();
  check("postcard", pc && pc.id === "zs-steps" && !pc.snap && pc.title === "The 392 Steps" && pc.w === 1200 && pc.h === 860 && pc.bytes > 30000, JSON.stringify(pc));
  const jpg = await page.evaluate(async () => { const c = (await window.__mufu.city.albumStore.list()).find((x) => x.id === "zs-steps"); const b = new Uint8Array(await c.image.arrayBuffer()); let s = ""; for (const x of b) s += String.fromCharCode(x); return btoa(s); });
  await fs.writeFile("test-results/shots/postcard-steps.jpg", Buffer.from(jpg, "base64"));

  await page.evaluate(() => window.__mufu.step(5, .1));
  await take();
  const retake = await page.evaluate(async () => (await window.__mufu.city.albumStore.list()).filter((c) => c.id === "zs-steps").length);
  check("retake", retake === 1, `copies of The 392 Steps after taking it twice: ${retake}`);

  const snap = await page.evaluate(async () => { const m = window.__mufu, w = m.city.world, s = w.spawn("stair");
    // 40 m off the stair's view along the axis, away from every marked view.
    let best = null;
    for (const [dx, dz] of [[40, 0], [-40, 0], [0, 40], [0, -40], [60, 30], [-60, -30]]) { const x = s.feet[0] + dx, z = s.feet[2] + dz, h = w.ground(x, z);
      if (h == null) continue; if (w.postcards.views.every((v) => Math.hypot(v.feet[0] - x, v.feet[2] - z) > 8)) { best = { feet: [x, h, z], look: [x, h + 1.6, z - 10] }; break; } }
    if (!best) return { error: "nowhere clear" };
    w.placeAt(best); m.step(20, .1); const near = m.city.nearView; const r = await m.city.postcard();
    return { near: near?.pc.id || null, snap: r?.snap, title: r?.title }; });
  check("snapshot", snap.near === null && snap.snap === true && /^A moment in /.test(snap.title || ""), JSON.stringify(snap));

  await page.evaluate(() => window.__mufu.city.album(true));
  await page.waitForFunction(() => document.querySelectorAll("#album-grid figure").length > 30, null, { timeout: 20000 }).catch(() => {});
  const album = await page.evaluate(() => ({ count: document.getElementById("album-count").textContent, total: document.getElementById("album-total").textContent,
    kept: document.querySelectorAll("#album-grid figure[data-id]").length, empty: document.querySelectorAll("#album-grid figure.empty").length, snaps: !!document.querySelector("#album-grid h3") }));
  await page.screenshot({ path: "test-results/shots/album.png" });
  check("album", album.count === "1" && album.total === "/ 36 views" && album.kept === 2 && album.empty === 35 && album.snaps, JSON.stringify(album));
  check("no page errors", errors.length === 0, JSON.stringify(errors.slice(0, 3)));
} finally {
  await browser.close();
}
if (fails.length) { console.error(`postcards FAILED: ${fails.join(", ")}`); process.exit(1); }
console.log("postcards ok");
