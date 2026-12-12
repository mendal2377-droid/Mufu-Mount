// Walking controls in the city (the owner, 12 Dec: "the users' action is broken and hard to move"),
// audited in the browser with keys held and time driven by __mufu.step:
//   turn       A and D turn the view (and the visitor) on the spot, easing in; the visitor stays put
//   walk       W eases up to walking pace within half a second, and eases down when let go
//   strafe     with the mouse held to look, D steps sideways and the view does not turn
//   back       S walks backwards, slower, the visitor still facing ahead
//   slow frames at 6 frames a second the visitor still walks at walking pace (frames up to 0.2 s count in full)
//   MUFU_TEST_URL=http://localhost:4191/ node tests/controls-browser.mjs
import { chromium } from "@playwright/test";
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"] });
const page = await browser.newPage({ viewport: { width: 1100, height: 700 } });
const errors = [], fails = [];
const check = (name, ok, detail) => { console.log(`${ok ? "ok  " : "FAIL"} ${name}: ${detail}`); if (!ok) fails.push(name); };
page.on("pageerror", (e) => errors.push(e.message));
await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
await page.addInitScript(() => localStorage.setItem("mufu-quality", "balanced"));
try {
  await page.goto(process.env.MUFU_TEST_URL || "http://localhost:4191/", { waitUntil: "domcontentloaded", timeout: 120000 });
  await page.waitForFunction(() => window.__mufu?.city?.active !== undefined, null, { timeout: 180000 });
  await page.evaluate(() => { window.__mufu.paused = true; window.__mufu.city.enter("zhongshan"); });
  await page.waitForFunction(() => window.__mufu.city.world?.body && window.__mufu.city.selected?.id === "zhongshan", null, { timeout: 600000 });
  const r = await page.evaluate(() => {
    const m = window.__mufu, w = m.city.world, key = (code, down) => document.body.dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { code, key: code, bubbles: true }));
    const reset = () => { w.placeAt(w.spawn("axis")); if (w.view !== "third") w.toggleView(); m.state.dragging = false; m.camera.rotation.set(-.12, w.heading + Math.PI, 0, "YXZ"); m.step(30, .05); };
    const pos = () => [w.body.x, w.body.z], dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const out = {};
    // Turn: hold D for 1 s.
    reset(); let y0 = m.camera.rotation.y, p0 = pos(); key("KeyD", true); m.step(4, .05); const early = Math.abs(m.camera.rotation.y - y0); m.step(16, .05); key("KeyD", false);
    out.turn = { deg: +((m.camera.rotation.y - y0) * 180 / Math.PI).toFixed(1), earlyDeg: +(early * 180 / Math.PI).toFixed(1), moved: +dist(pos(), p0).toFixed(2) };
    // Walk: hold W 2 s, sampling speed; let go and see it ease down.
    reset(); p0 = pos(); key("KeyW", true); const sp = []; let last = pos();
    for (let i = 0; i < 40; i++) { m.step(1, .05); const p = pos(); sp.push(dist(p, last) / .05); last = p; }
    key("KeyW", false); const stop = []; for (let i = 0; i < 10; i++) { m.step(1, .05); const p = pos(); stop.push(dist(p, last) / .05); last = p; }
    out.walk = { first: +sp[0].toFixed(2), at05s: +sp[9].toFixed(2), top: +Math.max(...sp).toFixed(2), afterRelease: +stop[1].toFixed(2), stoppedBy05s: +stop[9].toFixed(2) };
    // Strafe: mouse held, D for 1 s.
    reset(); y0 = m.camera.rotation.y; p0 = pos(); m.state.dragging = true; key("KeyD", true); m.step(20, .05); key("KeyD", false); m.state.dragging = false;
    const cy = m.camera.rotation.y, fx = -Math.sin(cy), fz = -Math.cos(cy), p1 = pos(), dx = p1[0] - p0[0], dz = p1[1] - p0[1];
    out.strafe = { turnedDeg: +((cy - y0) * 180 / Math.PI).toFixed(1), moved: +dist(p1, p0).toFixed(2), sideways: +Math.abs(dx * fz - dz * fx).toFixed(2) };
    // Back: S for 1.5 s.
    reset(); p0 = pos(); const h0 = w.heading; key("KeyS", true); m.step(30, .05); key("KeyS", false);
    out.back = { moved: +dist(pos(), p0).toFixed(2), headingChangeDeg: +Math.abs(Math.atan2(Math.sin(w.heading - h0), Math.cos(w.heading - h0)) * 180 / Math.PI).toFixed(1) };
    // Slow frames: W for 3 s at 6 frames a second.
    reset(); p0 = pos(); key("KeyW", true); m.step(18, 1 / 6); key("KeyW", false);
    out.slow = { mps: +(dist(pos(), p0) / 3).toFixed(2) };
    return out;
  });
  check("turn", Math.abs(r.turn.deg) > 70 && Math.abs(r.turn.deg) < 140 && r.turn.earlyDeg < Math.abs(r.turn.deg) / 4 && r.turn.moved < .05, JSON.stringify(r.turn));
  check("walk", r.walk.first < 1 && r.walk.at05s > 1.5 && r.walk.top < 1.8 && r.walk.afterRelease > .3 && r.walk.stoppedBy05s < .1, JSON.stringify(r.walk));
  check("strafe", Math.abs(r.strafe.turnedDeg) < 2 && r.strafe.sideways > 1.2, JSON.stringify(r.strafe));
  check("back", r.back.moved > 1.2 && r.back.headingChangeDeg < 10, JSON.stringify(r.back));
  check("slow frames", r.slow.mps > 1.5, JSON.stringify(r.slow));
  check("no page errors", errors.length === 0, JSON.stringify(errors.slice(0, 3)));
} finally {
  await browser.close();
}
if (fails.length) { console.error(`controls FAILED: ${fails.join(", ")}`); process.exit(1); }
console.log("controls ok");
