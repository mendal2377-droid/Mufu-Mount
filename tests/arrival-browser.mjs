// Arriving at a place and walking on (design/EXPERIENCE-DESIGN.md, piece 1), audited in the browser
// with time driven by __mufu.step:
//   card       gliding in to the Mausoleum, the title card shows on touchdown with its name and line
//   fades      after walking on 25 m it has gone
//   quiet      walking on for a few seconds hides the walking interface; standing still brings it back
//   space      at the landing spot, over 20 s, no walker drawn within 2 m of the visitor
// Shots: test-results/shots/arrival-*.png
//   MUFU_TEST_URL=http://localhost:4191/ node tests/arrival-browser.mjs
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
  await page.evaluate(() => window.__mufu.city.atlas.ready);
  // In by paraglider, as a pin does.
  await page.evaluate(() => { window.__mufu.paused = true; window.__mufu.city.enter("zhongshan", { drop: true }); });
  await page.waitForFunction(() => window.__mufu.city.world?.gliding, null, { timeout: 600000 });
  await page.waitForFunction(() => { const w = window.__mufu.city.world; return w.people?.figures; }, null, { timeout: 30000 }).catch(() => {});
  const glide = await page.evaluate(() => { const m = window.__mufu, w = m.city.world; let n = 0; while (w.gliding && n < 2000) { m.step(1, 1 / 30); n++; } m.step(45, 1 / 30);
    getComputedStyle(document.getElementById("arrival-card")).opacity; return n; });
  // The card's entrance is a CSS animation, in real time.
  await page.waitForTimeout(2600);
  const card = await page.evaluate(() => { const el = document.getElementById("arrival-card"), cs = getComputedStyle(el);
    return { shown: !el.hidden, opacity: +cs.opacity, name: document.getElementById("arrival-name").textContent, when: document.getElementById("arrival-when").textContent, line: document.getElementById("arrival-line").textContent }; });
  await page.screenshot({ path: "test-results/shots/arrival-card.png" });
  check("card", card.shown && card.opacity > .9 && /Mausoleum/.test(card.name) && card.when === "1926–1929" && /392/.test(card.line), `after a ${glide}-frame glide: ${JSON.stringify(card)}`);

  // Space: 20 s standing at the landing spot.
  const space = await page.evaluate(() => { const m = window.__mufu, w = m.city.world; let nearest = 99, frames = 0;
    for (let i = 0; i < 200; i++) { m.step(1, .1); frames++; for (const [x, , z] of w.people.positions()) nearest = Math.min(nearest, Math.hypot(x - w.body.x, z - w.body.z)); }
    return { frames, nearest: +nearest.toFixed(2), walkers: w.people.stats.people }; });
  check("space", space.nearest >= 2, `over ${space.frames} frames at the landing spot, the nearest walker ${space.nearest} m (${space.walkers} walkers drawn)`);

  // Walk on: the card fades, the screen goes quiet; stop: it comes back.
  const walk = await page.evaluate(() => { const m = window.__mufu, w = m.city.world, key = (d) => document.body.dispatchEvent(new KeyboardEvent(d ? "keydown" : "keyup", { code: "KeyW", key: "w", bubbles: true }));
    // Where the interface's fade is heading (its CSS transition switched off for the reading): headless
    // Chrome draws few frames here, so the transition itself crawls in real time.
    const vis = (sel) => { const el = document.querySelector(sel); if (!el || el.hidden) return null; el.style.transition = "none"; const o = +getComputedStyle(el).opacity; el.style.transition = ""; return o; };
    const x0 = w.body.x, z0 = w.body.z; key(true); m.step(170, 1 / 10); const walked = Math.hypot(w.body.x - x0, w.body.z - z0);
    const during = { quiet: document.body.classList.contains("quiet"), cardHidden: document.getElementById("arrival-card").classList.contains("leaving") || document.getElementById("arrival-card").hidden };
    during.clockOpacity = vis("#walk-environment");
    key(false); m.step(15, 1 / 10);
    const after = { quiet: document.body.classList.contains("quiet") };
    after.clockOpacity = vis("#walk-environment");
    return { walked: +walked.toFixed(1), during, after }; });
  check("fades", walk.walked > 25 && walk.during.cardHidden, JSON.stringify({ walked: walk.walked, cardHidden: walk.during.cardHidden }));
  check("quiet", walk.during.quiet && walk.during.clockOpacity !== null && walk.during.clockOpacity < .1 && !walk.after.quiet && walk.after.clockOpacity > .9, JSON.stringify(walk));
  await page.screenshot({ path: "test-results/shots/arrival-after-walk.png" });
  check("no page errors", errors.length === 0, JSON.stringify(errors.slice(0, 3)));
} finally {
  await browser.close();
}
if (fails.length) { console.error(`arrival FAILED: ${fails.join(", ")}`); process.exit(1); }
console.log("arrival ok");
