// Each effect's cost in the city. One at a time switched off, a frame timed with a GPU wait
// (one-pixel read), median of 25; the baseline again at the end to see drift.
//   MUFU_TEST_URL=http://localhost:4191/ node tools/perf/gpu-cost.mjs [quality] [place] [spawn] [hour]
import { chromium } from "@playwright/test";
const [quality = "balanced", place = "zifeng", spawn = "xinjiekou", hour = "11"] = process.argv.slice(2);
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
await page.addInitScript((q) => localStorage.setItem("mufu-quality", q), quality);
await page.goto(process.env.MUFU_TEST_URL || "http://localhost:4191/", { waitUntil: "domcontentloaded", timeout: 180000 });
await page.waitForFunction(() => window.__mufu?.city?.active !== undefined, null, { timeout: 300000 });
await page.evaluate(() => window.__mufu.city.atlas.ready);
await page.evaluate((p) => { window.__mufu.paused = true; window.__mufu.city.enter(p); }, place);
await page.waitForFunction((p) => { const c = window.__mufu.city; return c.selected?.id === p && c.world?.body; }, place, { timeout: 600000 });
await page.evaluate(() => window.__mufu.step(2, .1));
await page.waitForFunction(() => { const w = window.__mufu.city.world; return w.traffic && w.people?.figures; }, null, { timeout: 30000 }).catch(() => {});
const res = await page.evaluate(([spawn, hour]) => {
  const m = window.__mufu, w = m.city.world, fx = m.postfx, r = m.renderer, gl = r.getContext(), px = new Uint8Array(4);
  m.setClock(+hour, { sky: "clear", season: "summer" }); w.placeAt(w.spawn(spawn)); m.step(200, .1);
  const time = () => { m.step(10, 1 / 60); const a = []; for (let i = 0; i < 25; i++) { const t = performance.now(); m.step(1, 1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); a.push(performance.now() - t); } a.sort((x, y) => x - y); return +a[12].toFixed(1); };
  const passes = fx.composer.passes, aa = passes.find((p) => p.constructor.name.includes("FXAA") || p.material?.name?.includes?.("FXAA")) || passes.at(-1);
  const suns = []; w.scene.traverse((o) => { if (o.isDirectionalLight && o.castShadow) suns.push(o); });
  const out = { tier: fx.tier, dpr: r.getPixelRatio(), size: [r.domElement.width, r.domElement.height], shadowCasters: suns.length, base: time() };
  const tryOff = (name, off, on) => { off(); out[name] = time(); on(); };
  tryOff("noBloom", () => { fx.bloom.enabled = false; }, () => { fx.bloom.enabled = true; });
  const au = fx.atmosphere.uniforms;
  tryOff("noAO", () => { au.uAO.value = 0; }, () => { au.uAO.value = 1; });
  tryOff("noShafts", () => { au.uShafts.value = 0; }, () => { au.uShafts.value = 1; });
  tryOff("noAtmospherePass", () => { fx.atmosphere.enabled = false; }, () => { fx.atmosphere.enabled = true; });
  tryOff("noAA", () => { aa.enabled = false; }, () => { aa.enabled = true; });
  tryOff("noGrade", () => { fx.grade.enabled = false; }, () => { fx.grade.enabled = true; });
  tryOff("noShadows", () => { suns.forEach((s) => (s.castShadow = false)); }, () => { suns.forEach((s) => (s.castShadow = true)); });
  const dpr = r.getPixelRatio();
  tryOff("pixels75", () => { r.setPixelRatio(dpr * .75); fx.resize(); }, () => { r.setPixelRatio(dpr); fx.resize(); });
  tryOff("pixels50", () => { r.setPixelRatio(dpr * .5); fx.resize(); }, () => { r.setPixelRatio(dpr); fx.resize(); });
  // The scene alone, no post: straight to the screen.
  const cam = m.camera; const sceneOnly = []; for (let i = 0; i < 25; i++) { const t = performance.now(); r.setRenderTarget(null); r.render(w.scene, cam); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); sceneOnly.push(performance.now() - t); }
  sceneOnly.sort((x, y) => x - y); out.sceneRenderOnly = +sceneOnly[12].toFixed(1);
  out.baseAgain = time();
  return out;
}, [spawn, hour]);
console.log(JSON.stringify(res));
await browser.close();
