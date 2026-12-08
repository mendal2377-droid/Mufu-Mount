// Two runs of the judge set side by side (tests/judge-shots.mjs; design/JUDGE-SHOTS.md):
//
//   node tools/judge-compare.mjs <before> <after>
//
// writes test-results/judge/compare-<before>-<after>.html. Blind by default: each spot's pair is
// shown in a random order as A and B; pick the better one with the keys 1 and 2 (or a click), then
// Reveal shows which was which and the tally. Every spot also lists both runs' cost (step ms,
// triangles, draw calls), so a better look that costs too much shows at once.
import fs from "node:fs/promises";

const [before, after] = process.argv.slice(2);
if (!before || !after) { console.log("usage: node tools/judge-compare.mjs <before> <after>"); process.exit(1); }
const root = "test-results/judge";
const load = async (l) => JSON.parse(await fs.readFile(`${root}/${l}/judge.json`, "utf8"));
const [a, b] = await Promise.all([load(before), load(after)]);
const byId = new Map(b.spots.map((s) => [s.id, s]));
const rows = a.spots.filter((s) => byId.has(s.id)).map((s) => ({ id: s.id, before: s, after: byId.get(s.id) }));
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const clock = (h) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;
const cost = (s) => (s.error ? `error: ${esc(s.error)}` : `${s.frameMs != null ? `${s.frameMs} ms a frame (GPU), ` : ""}${s.stepMs} ms · ${(s.triangles / 1e6).toFixed(2)} M tris · ${s.calls} calls`);

const html = `<!doctype html><meta charset="utf-8"><title>Judge: ${esc(before)} vs ${esc(after)}</title>
<style>
 body{font:14px system-ui,sans-serif;margin:0;background:#1d1f22;color:#e8e4da}
 header{position:sticky;top:0;background:#26292d;padding:10px 16px;display:flex;gap:16px;align-items:center;z-index:2}
 h1{font-size:16px;margin:0}
 button{font:inherit;background:#d8a843;border:0;border-radius:6px;padding:6px 14px;cursor:pointer}
 section{padding:14px 16px;border-bottom:1px solid #333}
 h2{font-size:15px;margin:0 0 4px}
 .pair{display:grid;grid-template-columns:1fr 1fr;gap:8px}
 figure{margin:0;cursor:pointer;outline:3px solid transparent;border-radius:4px}
 figure.pick{outline-color:#d8a843}
 img{width:100%;display:block;border-radius:4px}
 figcaption{padding:4px 2px;color:#b9b3a6}
 .who{display:none;font-weight:600;color:#fff}
 body.shown .who{display:inline}
 .muted{color:#9a948a}
</style>
<header><h1>${esc(before)} vs ${esc(after)}</h1><span class="muted">${esc(a.sha)} · ${esc(b.sha)} · keys 1 and 2 pick, J and K move</span>
<button id="reveal">Reveal</button><span id="tally"></span></header>
${rows.map((r, i) => `<section data-i="${i}"><h2>${esc(r.id)}</h2><p class="muted">${esc(r.before.place)} · ${esc(r.before.spawn)} · ${r.before.mood ? esc(r.before.mood) + " (" + clock(r.before.hour) + " before, " + clock(r.after.hour) + " after)" : clock(r.before.hour)} · ${esc(r.before.sky)} · ${esc(r.before.season)}${r.before.view === "first" ? " · eye height" : ""}</p><div class="pair"></div></section>`).join("\n")}
<script>
const rows = ${JSON.stringify(rows.map((r) => ({ id: r.id, before: { src: `${before}/${r.id}.png`, cost: cost(r.before) }, after: { src: `${after}/${r.id}.png`, cost: cost(r.after) } })))};
const names = ${JSON.stringify({ before, after })};
const picks = {};
let cur = 0;
document.querySelectorAll("section").forEach((sec, i) => {
  const r = rows[i], flip = Math.random() < 0.5, order = flip ? ["after", "before"] : ["before", "after"];
  const pair = sec.querySelector(".pair");
  order.forEach((k, j) => {
    const f = document.createElement("figure");
    f.dataset.k = k;
    f.innerHTML = '<img loading="lazy" src="' + r[k].src + '"><figcaption>' + "AB"[j] + ' <span class="who">' + names[k] + " · " + r[k].cost + "</span></figcaption>";
    f.onclick = () => pick(i, j);
    pair.append(f);
  });
});
function pick(i, j) {
  const figs = document.querySelectorAll("section")[i].querySelectorAll("figure");
  figs.forEach((f, n) => f.classList.toggle("pick", n === j));
  picks[i] = figs[j].dataset.k;
  tally();
}
function tally() {
  const v = Object.values(picks), n = (k) => v.filter((x) => x === k).length;
  document.getElementById("tally").textContent = document.body.classList.contains("shown")
    ? names.after + " preferred " + n("after") + ", " + names.before + " " + n("before") + ", of " + rows.length
    : v.length + " of " + rows.length + " judged";
}
document.getElementById("reveal").onclick = () => { document.body.classList.toggle("shown"); tally(); };
const go = (i) => { cur = Math.max(0, Math.min(rows.length - 1, i)); document.querySelectorAll("section")[cur].scrollIntoView({ block: "start" }); };
addEventListener("keydown", (e) => {
  if (e.key === "1" || e.key === "2") { pick(cur, +e.key - 1); go(cur + 1); }
  else if (e.key === "j") go(cur + 1); else if (e.key === "k") go(cur - 1);
});
tally();
</script>`;
const file = `${root}/compare-${before}-${after}.html`;
await fs.writeFile(file, html);
console.log(`${rows.length} spots compared: ${file}`);
