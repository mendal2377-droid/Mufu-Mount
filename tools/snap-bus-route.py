"""Lay a bus line's off-road stretches onto the city's built carriageway (public/scenes/core/transit.json).

    python -I tools/snap-bus-route.py bus-34

Bus 34's OSM route follows a way through the north-west that the city did not build as carriageway
(the other half of a divided road, about 20 m from the half it built), so for 1.9 km the bus drove
12 to 30 m beside the road (design/OWNER-REQUESTS.md, known faults). This moves only the points that
lie more than 6 m from a road cell of the walk grid (public/scenes/core/walk.bin: road cells carry an
odd centimetre) onto the nearest built way of streets.json within 45 m, takes their heights from the
road there, and measures the stops and tunnels along the line again. Everything else is kept.
"""
import json
import math
import pathlib
import sys
from array import array

ROOT = pathlib.Path(__file__).resolve().parent.parent
SCENE = ROOT / 'public/scenes/core'
meta = json.loads((SCENE / 'scene.json').read_text(encoding='utf-8'))['walk']
heights = array('h')
heights.frombytes((SCENE / 'walk.bin').read_bytes())
NO = meta['noWalk']


def cell(x, y):
    """(height in m, is road) at Blender (x, north), or None off every grid; the first grid that holds it."""
    for g in meta['grids']:
        c = g.get('cell', meta['cell'])
        i, j = math.floor((x - g['x0']) / c), math.floor((y - g['y0']) / c)
        if 0 <= i < g['nx'] and 0 <= j < g['ny']:
            v = heights[g['offset'] + j * g['nx'] + i]
            return None if v == NO else (v / 100 + g.get('zOff', 0), bool(v & 1))
    return None


def road_near(x, y, r_max=45.0):
    """(distance, height, x, y) of the nearest road cell within r_max, or None."""
    r = 0.0
    while r <= r_max:
        n = max(1, int(2 * math.pi * r / 1.5))
        for k in range(n):
            a = 2 * math.pi * k / n
            c = cell(x + math.cos(a) * r, y + math.sin(a) * r)
            if c and c[1]:
                return r, c[0], x + math.cos(a) * r, y + math.sin(a) * r
        r += 1.5
    return None


def main(line_id):
    t = json.loads((SCENE / 'transit.json').read_text(encoding='utf-8'))
    line = next(l for l in t['lines'] if l['id'] == line_id)
    streets = json.loads((SCENE / 'streets.json').read_text(encoding='utf-8'))
    # The built ways, as the traffic keeps them (src/world-traffic.js): 70 % of their points on road.
    built = []
    for w in streets['ways']:
        f = w[3]
        pts = [(f[i], -f[i + 1]) for i in range(0, len(f), 2)]
        on = sum(1 for p in pts if (road_near(*p, 3.0) is not None))
        if on >= 0.7 * len(pts):
            built.append(pts)
    segs = [(a, b) for pts in built for a, b in zip(pts, pts[1:])]

    def project(x, y, ux, uy):
        """The nearest point of a built way running the bus's way (within 35 degrees of its direction
        (ux, uy), either sense): the nearest of any way picked cross streets and the line zigzagged."""
        best = None
        for (ax, ay), (bx, by) in segs:
            if abs(ax - x) > 60 and abs(bx - x) > 60:
                continue
            dx, dy = bx - ax, by - ay
            sl = math.hypot(dx, dy)
            if sl < 1e-6 or abs(dx * ux + dy * uy) / sl < math.cos(math.radians(35)):
                continue
            L = dx * dx + dy * dy or 1.0
            u = max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / L))
            px, py = ax + u * dx, ay + u * dy
            d = math.hypot(x - px, y - py)
            if best is None or d < best[0]:
                best = (d, px, py)
        return best

    # Points every 10 m along each stretch off the road, heights between them interpolated: the straight
    # line between two points laid on the road still cut across the ground off it (60 samples did).
    src_pts, src_z = [tuple(p) for p in line['pts']], list(line['z'])
    # Only the real stretches: runs of two or more segments that lie mostly over 8 m from a road cell.
    # Moving every point a few metres off (by Gulou, Dafangxiang) put the bus's stops out of step
    # (tests/bus-choose-browser.mjs failed).
    def off(a, b):
        """Most of the segment's 10 m samples over 8 m from a road cell."""
        L = math.dist(a, b)
        n = max(1, int(L // 10))
        bad = sum(1 for q in range(n + 1) if (lambda r: r is None or r[0] > 8)(road_near(a[0] + (b[0] - a[0]) * q / n, a[1] + (b[1] - a[1]) * q / n, 45.0)))
        return bad > (n + 1) / 2
    segoff = [off(a, b) for a, b in zip(src_pts, src_pts[1:])]
    flag, k = [False] * len(src_pts), 0
    while k < len(segoff):
        j = k
        while j < len(segoff) and segoff[j]:
            j += 1
        if j - k >= 2:
            flag[k:j + 1] = [True] * (j - k + 1)
        k = max(j, k + 1)
    old, oz, of = [src_pts[0]], [src_z[0]], [flag[0]]
    for i in range(1, len(src_pts)):
        a, b, za, zb = src_pts[i - 1], src_pts[i], src_z[i - 1], src_z[i]
        L = math.dist(a, b)
        if L > 12 and flag[i - 1] and flag[i]:
            n = int(L // 10)
            for q in range(1, n + 1):
                f = q / (n + 1)
                old.append((round(a[0] + (b[0] - a[0]) * f, 1), round(a[1] + (b[1] - a[1]) * f, 1)))
                oz.append(round(za + (zb - za) * f, 2))
                of.append(True)
        old.append(b)
        oz.append(zb)
        of.append(flag[i])
    line['z'] = oz
    cum_old = [0.0]
    for a, b in zip(old, old[1:]):
        cum_old.append(cum_old[-1] + math.dist(a, b))
    new, zs, moved = [], list(line['z']), 0
    for k, (x, y) in enumerate(old):
        near = road_near(x, y, 6.0)
        if of[k] and near is None:
            a, b = old[max(0, k - 1)], old[min(len(old) - 1, k + 1)]
            ul = math.dist(a, b) or 1.0
            p = project(x, y, (b[0] - a[0]) / ul, (b[1] - a[1]) / ul)
            # Where the street line itself lies off the cells the city built, the nearest road cell.
            if not p or p[0] >= 45 or road_near(p[1], p[2], 6.0) is None:
                c = road_near(x, y, 45.0)
                p = (c[0], c[2], c[3]) if c else None
            if p and p[0] < 45:
                h = road_near(p[1], p[2], 8.0)
                new.append((round(p[1], 1), round(p[2], 1)))
                if h:
                    zs[k] = round(h[1], 2)
                moved += 1
                continue
        new.append((x, y))
    cum = [0.0]
    for a, b in zip(new, new[1:]):
        cum.append(cum[-1] + math.dist(a, b))

    def remap(s):
        """Metres along the old line to metres along the new, by the same point-to-point fraction."""
        for i in range(1, len(cum_old)):
            if cum_old[i] >= s:
                f = (s - cum_old[i - 1]) / ((cum_old[i] - cum_old[i - 1]) or 1.0)
                return round(cum[i - 1] + f * (cum[i] - cum[i - 1]), 1)
        return round(cum[-1], 1)
    line['pts'] = [list(p) for p in new]
    line['z'] = zs
    for st in line['stops']:
        st['s'] = remap(st['s'])
    line['tunnel'] = [[remap(a), remap(b)] for a, b in line.get('tunnel', [])]
    line['elevated'] = [[remap(a), remap(b)] for a, b in line.get('elevated', [])]
    line['length'] = round(cum[-1], 1)
    (SCENE / 'transit.json').write_text(json.dumps(t, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(line_id, 'points', len(new), 'moved', moved, 'length', round(cum_old[-1]), '->', round(cum[-1]), 'built ways', len(built))


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'bus-34')
