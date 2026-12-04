"""Walkers' ways for the landmark worlds (design/LANDMARK-DETAIL-PLAN.md, round 2): OSM's footways,
pedestrian ways, paths and steps of each world, written to public/scenes/<id>/paths.json for
src/world-people.js, with the sites whose visitors walk them.

Format, as the city's (tools/street-ways.py) plus sites: {"kinds": [...], "ways": [[kind, site, [x0, z0,
x1, z1, ...]]], "sites": [{name, visits, stay, source}]}, the browser's frame (x east, z = -north).
site 0: a street way, walked at the city's street density; site k > 0: a way inside sites[k-1]'s
circle, its walkers that site's visitors (visits a day x stay in hours, over the day's curve and the
site's length of way).

Visitors a day on an ordinary day. Few are published; where a site has only holiday counts, an
ordinary day is taken as a fifth of a holiday day (ORDINARY: ours). Where nothing was found, the
figure is ours and says so.

    python tools/world-paths.py
"""
import json
import math
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
WALKS = ['footway', 'pedestrian', 'path', 'steps']
ORDINARY = 0.2       # an ordinary day against a holiday day: ours
# Xuanwu Lake: 52,000 visits a day over 19.85 km of park ways (src/world-people.js, the city's
# public/scenes/core/paths.json): its islands in the north world get the same walkers a kilometre.
LAKE = (52000, 19.85)

# id -> sites: (name, centre x, north, radius m, visits a day or None for Xuanwu's density, stay h, source)
SITES = {
    'zhongshan': [
        ('Sun Yat-sen Mausoleum', 0, 300, 450, 230000 * ORDINARY, 2,
         'record day 230,000 (Golden Week 2012, news.sina.com.cn 7 Oct 2012), a fifth of it'),
        ('Meiling Palace', -677, -1240, 220, 6000, 1.5, 'ours'),
        ('Ming Xiaoling', -1300, -600, 700, 15000, 2, 'ours'),
    ],
    'north': [
        ('Jiming Temple and Taicheng', 40, -40, 300, 10000, 1.5, 'ours'),
        ('Xuanwu Lake islands', -70, 1000, 650, None, 2, "Xuanwu Lake's 52,000 a day (Yangtse Evening Post), by length of way"),
    ],
    'oldsouth': [
        ('Fuzimiao', 40, -104, 320, 2299000 / 8 * ORDINARY, 2,
         '2,299,000 in the 8 days of National Day 2025 (yzwb.net 8 Oct 2025), a fifth of a day of it'),
        ('Laomendong', -60, -860, 260, 632000 / 8 * ORDINARY, 2,
         '632,000 in the 8 days of National Day 2025 (yzwb.net 8 Oct 2025), a fifth of a day of it'),
        ('Zhonghua Gate', -666, -987, 220, 8000, 1, 'ours'),
        ("Bao'en Temple", -426, -1245, 160, 5000, 1, 'ours'),
    ],
    'palace': [('Presidential Palace', 10, -60, 320, 8000, 1.5, 'ours')],
    'bridge': [('South Bridgehead Park', 60, 60, 350, 3000, 1, 'ours')],
    'niushou': [('Niushou Mountain', -40, -120, 300, 8000, 2, 'ours')],
    'qixia': [('Qixia Temple', 0, 40, 260, 8000, 2, 'ours'), ('Qixia maples', 130, 320, 320, 4000, 2, 'ours')],
}


def zhongshan_ways():
    """The Zhongshan world has no features.json: project its raw OSM ways (blender/build_zhongshan.py's frame)."""
    o = json.loads((ROOT / 'research/zhongshan/data/osm-zhongshan.json').read_text(encoding='utf-8'))
    lat0, lon0 = 32.0587677, 118.8486466
    kx = 111_320.0 * math.cos(math.radians(lat0))
    out = []
    for e in o['elements']:
        t = e.get('tags', {})
        if e['type'] == 'way' and t.get('highway') in WALKS and e.get('geometry'):
            out.append({'kind': t['highway'], 'tags': t, 'pts': [((g['lon'] - lon0) * kx, (g['lat'] - lat0) * 110_574.0) for g in e['geometry']]})
    return out


def main():
    for wid, sites in SITES.items():
        if wid == 'zhongshan':
            ways = zhongshan_ways()
        else:
            ways = json.loads((ROOT / f'research/{wid}/data/features.json').read_text(encoding='utf-8'))['ways']
        walks, km = [], [0.0] * len(sites)
        for w in ways:
            kind, tags = w.get('kind'), w.get('tags', {})
            if kind not in WALKS or len(w['pts']) < 2 or tags.get('tunnel') not in (None, 'no'):
                continue
            pts = [tuple(p[:2]) for p in w['pts']]
            mx = sum(p[0] for p in pts) / len(pts)
            my = sum(p[1] for p in pts) / len(pts)
            site = next((k + 1 for k, s in enumerate(sites) if math.hypot(mx - s[1], my - s[2]) < s[3]), 0)
            if site:
                km[site - 1] += sum(math.dist(a, b) for a, b in zip(pts, pts[1:])) / 1000
            flat = []
            for x, n in pts:
                flat += [round(x, 1), round(-n, 1)]
            walks.append([WALKS.index(kind), site, flat])
        # Strolls (ours): straight lines between the world's own landing spots inside each site, so the
        # plazas OSM maps no way across (Niushou's, the Mausoleum's, the palace's forecourt) have walkers.
        spots = [(sp['position'][0], -sp['position'][2]) for sp in
                 json.loads((ROOT / f'public/scenes/{wid}/scene.json').read_text(encoding='utf-8')).get('spawns', {}).values()]
        for k, (_, cx, cy, r, *_rest) in enumerate(sites):
            inside = [q for q in spots if math.hypot(q[0] - cx, q[1] - cy) < r]
            for i in range(len(inside)):
                for j in range(i + 1, len(inside)):
                    a_, b_ = inside[i], inside[j]
                    L = math.dist(a_, b_)
                    if L < 25:
                        continue
                    km[k] += L / 1000
                    walks.append([WALKS.index('pedestrian'), k + 1, [round(a_[0], 1), round(-a_[1], 1), round(b_[0], 1), round(-b_[1], 1)]])
        out = []
        for k, (name, _, _, _, visits, stay, source) in enumerate(sites):
            if visits is None:
                visits = LAKE[0] * km[k] / LAKE[1]
            # Fuzimiao and Laomendong are busiest in the evening, as the city's streets; the rest as a park.
            out.append({'name': name, 'visits': round(visits), 'stay': stay, 'km': round(km[k], 2), 'source': source,
                        'day': 'street' if name in ('Fuzimiao', 'Laomendong') else 'park'})
        path = ROOT / f'public/scenes/{wid}/paths.json'
        path.write_text(json.dumps({'kinds': WALKS, 'ways': walks, 'sites': out}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        print(wid, len(walks), 'ways', [(s['name'], s['visits'], s['km']) for s in out], f'{path.stat().st_size // 1024} KB')


if __name__ == '__main__':
    main()
