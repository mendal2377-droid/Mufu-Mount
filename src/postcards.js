import * as THREE from 'three';
import {titleCase} from './arrival-cards.js';

// Postcards and the album (design/EXPERIENCE-DESIGN.md, piece 3). Each place has two or three views,
// marked in the world by a small floating card; standing there and pressing P takes a postcard of
// that view, as a visitor would frame it, at eye height: the picture with a paper border, the view's
// name, the place, the season and the hour. P anywhere else keeps a snapshot of what is on screen.
// The postcards are kept in this browser (IndexedDB) and gathered in the album (B), which can be
// downloaded as pictures to keep.
//
// The views are the worlds' own named spawns (blender/build_*.py: each looks at its landmark), or a
// place's own landing point (src/nanjing.js WORLDS). The titles are ours.

export const POSTCARDS = [
  {id: 'zs-arch', place: 'zhongshan', title: 'The Bo’ai Arch', at: {zhongshan: 'axis', core: 'zs-axis'}},
  {id: 'zs-steps', place: 'zhongshan', title: 'The 392 Steps', at: {zhongshan: 'stair', core: 'zs-stair'}},
  {id: 'zs-hall', place: 'zhongshan', title: 'The Sacrificial Hall', at: {zhongshan: 'hall', core: 'zs-hall'}},
  {id: 'zs-music', place: 'zhongshan', title: 'The Music Stage', at: {zhongshan: 'music', core: 'zs-music'}},
  {id: 'meiling', place: 'zhongshan', title: 'Meiling Palace', at: {zhongshan: 'meiling', core: 'zs-meiling'}},
  {id: 'xiaoling', place: 'xiaoling', title: 'Ming Xiaoling', at: {zhongshan: 'xiaoling', core: 'zs-xiaoling'}},
  {id: 'wengzhong', place: 'xiaoling', title: 'The Stone Guardians', at: {zhongshan: 'wengzhong', core: 'zs-wengzhong'}},
  {id: 'jiming', place: 'jiming', title: 'Jiming Temple', at: {north: 'jiming'}},
  {id: 'jiming-pagoda', place: 'jiming', title: 'The Medicine Buddha Pagoda', at: {north: 'pagoda'}},
  {id: 'cherry', place: 'jiming', title: 'The Cherry Avenue', at: {north: 'cherry'}},
  {id: 'taicheng', place: 'xuanwu', title: 'From the Wall at Taicheng', at: {north: 'taicheng'}},
  {id: 'xuanwu', place: 'xuanwu', title: 'Xuanwu Lake', at: {north: 'xuanwu'}},
  {id: 'qinhuai', place: 'qinhuai', title: 'The Qinhuai River', at: {oldsouth: 'qinhuai'}},
  {id: 'fuzimiao', place: 'qinhuai', title: 'The Confucius Temple', at: {oldsouth: 'fuzimiao'}},
  {id: 'zhonghua', place: 'zhonghua', title: 'Zhonghua Gate', at: {oldsouth: 'zhonghua'}},
  {id: 'wall', place: 'zhonghua', title: 'On the City Wall', at: {oldsouth: 'wall'}},
  {id: 'baoen', place: 'zhonghua', title: 'The Bao’en Pagoda', at: {oldsouth: 'baoen'}},
  {id: 'mendong', place: 'mendong', title: 'Laomendong’s Lanes', at: {oldsouth: 'mendong'}},
  {id: 'palace-gate', place: 'palace', title: 'The Palace Gate', at: {palace: 'palace', core: 'palace'}},
  {id: 'palace-garden', place: 'palace', title: 'The Palace Garden', at: {palace: 'garden'}},
  {id: 'zichao', place: 'palace', title: 'The Zichao Building', at: {palace: 'zichao'}},
  {id: 'bridgehead', place: 'bridge', title: 'The Bridgehead', at: {bridge: 'bridge'}},
  {id: 'bridge-deck', place: 'bridge', title: 'On the Bridge Deck', at: {bridge: 'deck'}},
  {id: 'bridge-river', place: 'bridge', title: 'The Yangtze Bank', at: {bridge: 'riverside'}},
  {id: 'niushou', place: 'niushou', title: 'Niushou Mountain', at: {niushou: 'niushou'}},
  {id: 'niushou-dome', place: 'niushou', title: 'The Usnisa Palace', at: {niushou: 'dome'}},
  {id: 'niushou-pagoda', place: 'niushou', title: 'The Pagoda', at: {niushou: 'pagoda'}},
  {id: 'qixia', place: 'qixia', title: 'The Mountain Gate', at: {qixia: 'qixia'}},
  {id: 'qixia-pagoda', place: 'qixia', title: 'The Sheli Pagoda', at: {qixia: 'pagoda'}},
  {id: 'qixia-maples', place: 'qixia', title: 'The Maples', at: {qixia: 'maples'}},
  {id: 'xinjiekou', place: 'zifeng', title: 'Xinjiekou', at: {core: 'xinjiekou'}},
  {id: 'gulou', place: 'zifeng', title: 'Gulou, below Zifeng', at: {core: 'gulou'}},
  {id: 'mufu', place: 'mufu', title: 'Mufu Mountain', at: {core: 'mufu'}},
  {id: 'wutang-square', place: 'mufu', title: 'Wutang Square · 五塘广场', at: {core: {at: [-1065,-7860], look: [-1090,-7850]}}},
  {id: 'wutang-village', place: 'mufu', title: 'Wutang Village · 五塘村', at: {core: {at: [-1168,-7655], look: [-1159,-7654]}}},
  {id: 'yuejiang', place: 'yuejiang', title: 'Yuejiang Tower', at: {core: {at: [-3880, -6009], look: [-4008, -6009]}}},
  {id: 'mochou', place: 'mochou', title: 'Mochou Lake', at: {core: {at: [-2578, 134], look: [-2500, 400]}}},
  {id: 'zijin', place: 'zijin', title: 'Toutuo Ridge', at: {core: {at: [5048, -3376], look: [5038, -3410]}}},
];

const NEAR = 3.5;          // metres from a view's spot to take its postcard
const SEE = 70;            // metres within which its marker shows
const EYE = 1.65;

// --- The markers ---------------------------------------------------------------------------------
// A small paper card floating over each view's spot, bobbing gently; gold once its postcard is kept.
function markerTexture(kept) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = kept ? '#f6d68a' : '#fbf3df'; g.strokeStyle = '#7a5a2e'; g.lineWidth = 5;
  g.beginPath(); g.roundRect(6, 6, 116, 84, 8); g.fill(); g.stroke();
  // A picture's frame and a stamp.
  g.strokeStyle = '#5d6f63'; g.lineWidth = 4; g.strokeRect(18, 20, 60, 46);
  g.fillStyle = '#c9473b'; g.fillRect(88, 20, 24, 28);
  g.fillStyle = '#5d6f63'; g.fillRect(18, 74, 92, 5);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The markers of one world's views. spawnOf(spec) gives {feet: [x, y, z], look: [x, y, z]}. */
export function createPostcardMarkers({world, scene, spawnOf}) {
  const fresh = markerTexture(false), kept = markerTexture(true);
  const views = [];
  for (const pc of POSTCARDS) {
    const spec = pc.at[world.id];
    if (!spec) continue;
    const s = spawnOf(spec);
    if (!s) continue;
    const mat = new THREE.SpriteMaterial({map: fresh, transparent: true, depthWrite: false, fog: true});
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(.9, .675, 1); sprite.name = `Postcard ${pc.id}`;
    sprite.position.set(s.feet[0], s.feet[1] + 2.3, s.feet[2]);
    scene.add(sprite);
    views.push({pc, feet: s.feet, look: s.look, sprite, base: s.feet[1] + 2.3});
  }
  return {
    views,
    /** Each frame: t, the visitor's position, and the ids already kept. The view within reach, or null. */
    update(t, body, keptIds) {
      let near = null;
      for (const v of views) {
        const d = Math.hypot(v.feet[0] - body.x, v.feet[2] - body.z);
        // Once in range the camera prompt takes over. The sprite would
        // otherwise sit between a third-person camera and the traveller.
        if (d < NEAR && (!near || d < near.d)) near = {view: v, d};
        v.sprite.visible = d >= NEAR && d < SEE;
        if (!v.sprite.visible) continue;
        v.sprite.position.y = v.base + Math.sin(t * 1.4 + v.feet[0]) * .08;
        v.sprite.material.map = keptIds.has(v.pc.id) ? kept : fresh;
        v.sprite.material.opacity = THREE.MathUtils.smoothstep(d, NEAR, NEAR+3) *
          (1 - THREE.MathUtils.smoothstep(d, SEE * .55, SEE));
      }
      return near?.view || null;
    },
    dispose() { for (const v of views) { scene.remove(v.sprite); v.sprite.material.dispose(); } fresh.dispose(); kept.dispose(); },
  };
}

// --- The postcard ----------------------------------------------------------------------------------
const SEASON = {spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter'};
export function clockText(hour) {
  const h = Math.floor(hour), m = Math.round((hour - h) * 60) % 60, h12 = ((h + 11) % 12) + 1;
  return `${h12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

/** A postcard from a picture of the screen: paper, the picture, its title, the place, the season and
 *  the hour, and a postmark. Returns a canvas. */
export function composePostcard(source, {title, place, zh, season, hour}) {
  const W = 1200, H = 860, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#f3ead6'; g.fillRect(0, 0, W, H);
  // A little paper grain.
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(120,90,50,${Math.random() * .05})`; g.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
  // The picture: the middle of the screen at 16:9, inside a thin dark rule.
  const pw = W - 80, ph = Math.round(pw * 9 / 16), sw = source.width, sh = source.height;
  const scale = Math.max(pw / sw, ph / sh), cw = pw / scale, ch = ph / scale;
  g.drawImage(source, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 40, 40, pw, ph);
  g.strokeStyle = '#3d3a32'; g.lineWidth = 2; g.strokeRect(40, 40, pw, ph);
  // The words.
  const y0 = 40 + ph + 62;
  g.fillStyle = '#2c2a24'; g.font = '500 42px "Playfair Display", Georgia, serif'; g.textBaseline = 'alphabetic';
  g.fillText(title, 44, y0);
  g.fillStyle = '#5a5246'; g.font = '22px Georgia, serif';
  g.fillText(`${place}${zh ? '  ' + zh : ''}  ·  Nanjing  ·  ${SEASON[season] || ''}, ${clockText(hour)}`, 46, y0 + 40);
  // The postmark: a red ring with 金陵 and the season.
  const px = W - 128, py = y0 - 10;
  g.strokeStyle = '#b8473a'; g.lineWidth = 4; g.beginPath(); g.arc(px, py, 62, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 2; g.beginPath(); g.arc(px, py, 52, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#b8473a'; g.textAlign = 'center'; g.font = '600 30px "Noto Serif SC", serif'; g.fillText('金陵', px, py + 4);
  g.font = '15px Georgia, serif'; g.fillText((SEASON[season] || '').toUpperCase(), px, py + 30);
  g.textAlign = 'start';
  return c;
}

// --- Keeping them: IndexedDB in this browser ---------------------------------------------------------
const DB = 'mufu-album', STORE = 'cards', SNAP_CAP = 24;
function open() {
  return new Promise((res, rej) => {
    if (!('indexedDB' in globalThis)) return rej(new Error('no IndexedDB'));
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, {keyPath: 'id'});
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
const tx = (db, mode, fn) => new Promise((res, rej) => { const t = db.transaction(STORE, mode), s = t.objectStore(STORE), out = fn(s); t.oncomplete = () => res(out?.result ?? out); t.onerror = () => rej(t.error); });

/** The album's store; in memory only if this browser keeps nothing (private windows). */
export function createAlbumStore() {
  const memory = new Map();
  let db = null;
  const ready = open().then((d) => { db = d; }).catch(() => { db = null; });
  return {
    ready,
    async put(card) {
      await ready;
      let persisted = false;
      if (db) {
        try {
          await tx(db, 'readwrite', s => s.put(card));
          persisted = true;
        } catch { /* Quota and private browsing may block writes after open. */ }
      }
      if (persisted) memory.delete(card.id);
      else memory.set(card.id, card);
      const snaps = (await this.list()).filter(c => c.snap).sort((a,b) => b.taken - a.taken);
      for (const old of snaps.slice(SNAP_CAP)) {
        memory.delete(old.id);
        if (db) await tx(db, 'readwrite', s => s.delete(old.id)).catch(() => {});
      }
      return persisted;
    },
    async list() {
      await ready;
      const saved = db ? await tx(db, 'readonly', s => s.getAll()).catch(() => []) : [];
      return [...saved.filter(c => !memory.has(c.id)), ...memory.values()];
    },
    async clear() { await ready; memory.clear(); if (db) await tx(db, 'readwrite', (s) => s.clear()); },
  };
}

/** The place name for a card: the map's name in title case. */
export const placeName = (p) => (p ? titleCase(p.name) : 'Nanjing');

/** The album as one picture: every kept postcard in rows of three, in the order of the views. */
export async function albumSheet(cards) {
  const imgs = await Promise.all(cards.map((c) => createImageBitmap(c.image)));
  const cols = 3, cw = 600, ch = 430, gap = 24, rows = Math.ceil(imgs.length / cols) || 1;
  const c = document.createElement('canvas'); c.width = cols * cw + (cols + 1) * gap; c.height = rows * ch + (rows + 1) * gap + 90;
  const g = c.getContext('2d');
  g.fillStyle = '#2b3f37'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#f3ead6'; g.font = '500 40px "Playfair Display", Georgia, serif'; g.fillText('Nanjing · 金陵', gap, 62);
  imgs.forEach((im, i) => g.drawImage(im, gap + (i % cols) * (cw + gap), 90 + gap + Math.floor(i / cols) * (ch + gap), cw, ch));
  return new Promise((res) => c.toBlob(res, 'image/jpeg', .88));
}
