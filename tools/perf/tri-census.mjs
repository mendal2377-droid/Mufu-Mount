// What the triangles are. Every visible mesh in the world's scene, its triangles times its
// instance count, grouped by name (and whether it casts shadows, so it is drawn again in the shadow pass).
//   MUFU_TEST_URL=http://localhost:4191/ node tools/perf/tri-census.mjs [place] [spawn]
import { chromium } from "@playwright/test";
const [place = "zifeng", spawn = "xinjiekou"] = process.argv.slice(2);
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
await page.addInitScript(() => localStorage.setItem("mufu-quality", "balanced"));
await page.goto(process.env.MUFU_TEST_URL || "http://localhost:4191/", { waitUntil: "domcontentloaded", timeout: 180000 });
await page.waitForFunction(() => window.__mufu?.city?.active !== undefined, null, { timeout: 300000 });
await page.evaluate(() => window.__mufu.city.atlas.ready);
await page.evaluate((p) => { window.__mufu.paused = true; window.__mufu.city.enter(p); }, place);
await page.waitForFunction((p) => { const c = window.__mufu.city; return c.selected?.id === p && c.world?.body; }, place, { timeout: 600000 });
await page.evaluate(() => window.__mufu.step(2, .1));
await page.waitForFunction(() => { const w = window.__mufu.city.world; return w.traffic && w.people?.figures; }, null, { timeout: 30000 }).catch(() => {});
const res = await page.evaluate((spawn) => {
  const m = window.__mufu, w = m.city.world; m.setClock(11, { sky: "clear", season: "summer" }); w.placeAt(w.spawn(spawn)); m.step(200, .1);
  // What the camera actually sees: three.js's own frustum test, for meshes it culls.

  const groups = new Map(); let total = 0, shadow = 0;
  const vis = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  w.scene.traverse((o) => {
    if (!o.isMesh || !vis(o)) return;
    const g = o.geometry, tris = (g.index ? g.index.count : g.attributes.position.count) / 3, n = o.isInstancedMesh ? o.count : 1;
    if (!n) return;
    const t = tris * n, key = (o.name || o.material?.name || "(unnamed)").replace(/\d+/g, "#").slice(0, 40) + (o.castShadow ? " [casts]" : "");
    const e = groups.get(key) || { tris: 0, meshes: 0, culled: o.frustumCulled }; e.tris += t; e.meshes++; groups.set(key, e); total += t; if (o.castShadow) shadow += t;
  });
  return { total, shadowCasting: shadow, top: [...groups].sort((a, b) => b[1].tris - a[1].tris).slice(0, 30).map(([k, e]) => `${(e.tris / 1e6).toFixed(2)} M  ${e.meshes} meshes  ${e.culled ? "culled" : "always"}  ${k}`) };
}, spawn);
console.log(`visible triangles ${(res.total / 1e6).toFixed(2)} M (before frustum culling), shadow-casting ${(res.shadowCasting / 1e6).toFixed(2)} M`);
console.log(res.top.join("\n"));
await browser.close();
