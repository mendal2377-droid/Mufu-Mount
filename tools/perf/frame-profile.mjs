// Where a frame's time goes in the city, walking at Xinjiekou in real time. Each world system's
// update is wrapped with a timer; the render is timed with a GPU wait (one-pixel read) after it.
//   MUFU_TEST_URL=http://localhost:4191/ node tools/perf/frame-profile.mjs [quality] [place] [spawn]
import { chromium } from "@playwright/test";
const [quality = "balanced", place = "zifeng", spawn = "xinjiekou"] = process.argv.slice(2);
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
await page.addInitScript((q) => localStorage.setItem("mufu-quality", q), quality);
await page.goto(process.env.MUFU_TEST_URL || "http://localhost:4191/", { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForFunction(() => window.__mufu?.city?.active !== undefined, null, { timeout: 180000 });
await page.evaluate(() => window.__mufu.city.atlas.ready);
await page.evaluate((p) => window.__mufu.city.enter(p), place);
await page.waitForFunction((p) => { const c = window.__mufu.city; return c.selected?.id === p && c.world?.body; }, place, { timeout: 600000 });
await page.waitForFunction(() => { const w = window.__mufu.city.world; return w.traffic !== undefined && w.people?.figures; }, null, { timeout: 30000 }).catch(() => {});
const res = await page.evaluate(async (spawn) => {
  const m = window.__mufu, w = m.city.world, T = {}, wrap = (name, obj, fn) => { if (!obj || !obj[fn]) return; const f = obj[fn].bind(obj);
    obj[fn] = (...a) => { const t0 = performance.now(); const r = f(...a); (T[name] ||= []).push(performance.now() - t0); return r; }; };
  m.setClock(11, { sky: "clear", season: "summer" }); w.placeAt(w.spawn(spawn));
  for (const k of ["traffic", "people", "boats", "birds", "cyclists", "nav", "taxi", "transit", "keepsakes", "journeys"]) wrap(k, w[k], "update");
  wrap("world.frame", w, "frame"); wrap("world.walk", w, "walk"); wrap("world.placeCamera", w, "placeCamera");
  const r = m.renderer, gl = r.getContext(), px = new Uint8Array(4);
  wrap("renderer.render", r, "render");
  const frames = [];
  document.body.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW", key: "w", bubbles: true }));
  await new Promise((res) => { let last = performance.now(), n = 0; const f = () => { const now = performance.now(); frames.push(now - last); last = now; if (++n < 240) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
  document.body.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyW", key: "w", bubbles: true }));
  // GPU: a frame's full work, waited for.
  const gpu = []; m.paused = true; for (let i = 0; i < 20; i++) { const a = performance.now(); m.step(1, 1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); gpu.push(performance.now() - a); } m.paused = false;
  const stat = (a) => { const s = [...a].sort((x, y) => x - y); return { n: s.length, p50: +s[s.length >> 1].toFixed(2), p90: +s[Math.floor(s.length * .9)].toFixed(2), max: +s.at(-1).toFixed(1), sumPerFrame: +(a.reduce((x, y) => x + y, 0) / 240).toFixed(2) }; };
  const out = { frame: stat(frames), frameWithGpuWait: stat(gpu), info: { tris: r.info.render.triangles, calls: r.info.render.calls, programs: r.info.programs?.length, textures: r.info.memory.textures, geometries: r.info.memory.geometries }, dpr: r.getPixelRatio(), shadow: r.shadowMap.enabled };
  for (const [k, v] of Object.entries(T)) out[k] = stat(v);
  // Long frames: how many over 100 ms.
  out.over100 = frames.filter((f) => f > 100).length;
  return out;
}, spawn);
console.log(JSON.stringify(res, null, 1));
await browser.close();
