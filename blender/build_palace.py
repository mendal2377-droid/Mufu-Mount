"""Presidential Palace 总统府: the 1929 gate, the Qing great hall, the Zichao Building, the West Garden.

    D:/soft/blender/blender.exe -b --factory-startup --python blender/build_palace.py [-- --no-render]

Evidence (research/palace/FACTS.md; Wikipedia/Commons photographs, inspection only): OSM gives the
gate (way 321096461, height 12.4), the great hall 大堂 (321096460), the Zichao Building 子超楼
(321096452), Sun Yat-sen's office in the West Garden (625069539), Taiping Lake 太平湖 (532885964) and
the Executive Yuan blocks (625069540, 1015404006). Shapes: a grey stone neoclassical gate with three
round arches, paired columns, a stepped attic with gold characters and a flagpole; a wide Qing hall
with red columns, dark timber front and grey hip-and-gable roof; the Zichao Building in ochre brick,
five storeys with a cream central bay of loggias; the marble boat 不系舟 with a timber cabin.
Assumptions: storey heights, courtyard walls and side wings, roof heights, garden planting.
"""
import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import area_common as ac  # noqa: E402
import kit  # noqa: E402
import kit_oldcity as oc  # noqa: E402
import core_xuanwu as xw  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
OUT_BLEND = ROOT / 'art-src' / 'palace.blend'
RENDERS = ROOT / 'design' / 'palace'
RENDER = '--no-render' not in sys.argv
rnd = random.Random(1929)

A = ac.Area('palace')
F = A.feats
PATCH = ((-330.0, 270.0), (-270.0, 260.0))
AX = 9.5                                   # the axis: gate, great hall and Zichao Building line up at x ≈ 9.5
Z = 0.0
kit.PALETTE.update({'palace_stone': '#A8A190', 'zichao_brick': '#C9A465', 'zichao_cream': '#EDE4CF',
                    'courtyard_wall': '#B4AFA4', 'koi': '#E8763A'})


def building(name):
    return next(b for b in F['buildings'] if b['name'] == name)


lake = next(w['pts'] for w in F['water'] if w['name'] == '太平湖')
lake_mask = ac.Mask([lake], A.extent, 2.0)


def ground(x, y):
    if lake_mask.at(x, y):
        return Z - 1.6, 1
    return Z, (0 if -150 < x < 160 and -150 < y < 150 else 2)


def zground(x, y):
    return ground(x, y)[0]


def collection(name, parent):
    c = bpy.data.collections.new(name)
    parent.children.link(c)
    return c


def _cyl(bm, x, y, z0, z1, r0, r1=None, seg=16, mi=0):
    """An upright cylinder (or cone) from z0 to z1."""
    c = bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r0, radius2=r1 if r1 is not None else r0, depth=z1 - z0)
    bmesh.ops.translate(bm, vec=(x, y, (z0 + z1) / 2), verts=c['verts'])
    for f in {f for v in c['verts'] for f in v.link_faces}:
        f.material_index = mi


def _ball(bm, center, r, mi=0, sub=1, scale=(1, 1, 1)):
    c = bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    bmesh.ops.transform(bm, matrix=Matrix.Translation(center) @ Matrix.Diagonal((*scale, 1)), verts=c['verts'])
    for f in {f for v in c['verts'] for f in v.link_faces}:
        f.material_index = mi


def _lion(bm, x, y, mi, mirror=1):
    """A seated stone lion on its plinth, facing the street (-Y): haunches, chest, mane, face,
    forelegs, a ball under one paw (simplified; the photographs are not close enough for more)."""
    kit.add_box(bm, (x, y, 0.55), (1.6, 2.1, 1.1), mi=mi)
    kit.add_box(bm, (x, y, 1.18), (1.75, 2.25, 0.16), mi=mi)
    kit.add_box(bm, (x, y + 0.4, 1.65), (1.15, 1.1, 0.8), mi=mi)            # haunches
    _ball(bm, (x, y - 0.05, 2.05), 0.6, mi, scale=(0.85, 0.9, 1.15))       # chest
    _ball(bm, (x, y - 0.3, 2.75), 0.62, mi, scale=(1.0, 0.85, 0.95))       # mane
    kit.add_box(bm, (x, y - 0.82, 2.68), (0.6, 0.4, 0.55), mi=mi)          # face
    kit.add_box(bm, (x, y - 1.02, 2.55), (0.34, 0.12, 0.22), mi=mi)        # muzzle
    for sx in (-0.33, 0.33):
        kit.add_box(bm, (x + sx, y - 0.55, 1.75), (0.26, 0.3, 1.0), mi=mi)  # forelegs
        _ball(bm, (x + sx * 1.25, y - 0.15, 3.15), 0.13, mi)                # ears
    _ball(bm, (x + mirror * 0.36, y - 0.78, 1.45), 0.2, mi)                 # the ball under a paw


def build_gate(coll, overhead):
    """门楼 (1929): 30 x 8 m, 12.4 m to the top of the attic (OSM way 321096461). From a frontal
    photograph from Changjiang Road (Commons, "Main gate of the Presidential Palace, Nanjing 2.jpg",
    2021, CC BY-SA 4.0), scaled to OSM's 30 m: three round arches, the middle one 4.8 m wide and
    5.6 m high, the side ones 3.6 by 4.3 m, all closed by iron lattice; eight engaged columns in
    pairs (at the ends and either side of the middle arch), 7.5 m with their capitals; architrave,
    frieze and cornice to 8.8 m; an emblem panel over each side arch; a long attic 13 m wide with
    總統府 in gold, and a smaller block over it to 12.2 m carrying the flagpole; stone lions.
    The middle arch is the way in: its piers are solid, the stone over the passage and its vault go
    in the Overhead collection (the walk grid's rays pass through it), and its lattice gates stand
    folded back against the passage walls. Mouldings and the emblem are simplified; the back face
    (not photographed) repeats the arches without the columns."""
    bm, ob, vb = bmesh.new(), bmesh.new(), bmesh.new()
    y = -152.0
    D = 8.0                      # depth
    fy = y - D / 2               # the street face
    HW = 15.2                    # half the width
    TOP = 7.55                   # top of the capitals, foot of the architrave
    # The middle bay with its walkable arch, then the two side blocks.
    oc.arched_wall(bm, ob, vb, Matrix.Translation((AX, y, 0.0)), 9.0, D, TOP, 4.8, 3.2, mi=0, mi_top=0)
    for sx in (-1, 1):
        kit.add_box(bm, (AX + sx * (4.5 + (HW - 4.5) / 2), y, TOP / 2), (HW - 4.5, D, TOP), mi=0)
    # A ring of voussoirs and a keystone round the middle arch, front and back.
    for face in (-1, 1):
        for k in range(13):
            a = math.pi * k / 12
            R = Matrix.Translation((AX + 2.65 * math.cos(a), y + face * (D / 2 + 0.06), 3.2 + 2.65 * math.sin(a))) @ Matrix.Rotation(-a, 4, 'Y')
            kit.add_box(ob, (0, 0, 0), (0.55, 0.12, 0.74), mi=0, matrix=R)   # wide enough to close the ring
        kit.add_box(ob, (AX, y + face * (D / 2 + 0.1), 5.95), (0.62, 0.22, 0.9), mi=0)
    # The side arches: a dark recess in a raised ring and a keystone; on the street side a lattice of
    # iron bars inside the arch's outline.
    for sx in (-1, 1):
        cx = AX + sx * 9.0
        for face in (-1, 1):
            f = '+Y' if face > 0 else '-Y'
            kit.arch_panel(bm, (cx, y + face * 4.0, 0.0), 4.3, 4.65, depth=0.24, mi=0, facing=f)
            kit.arch_panel(bm, (cx, y + face * 4.06, 0.0), 3.6, 4.3, depth=0.24, mi=1, facing=f)
            kit.add_box(bm, (cx, y + face * 4.14, 4.5), (0.5, 0.2, 0.75), mi=0)
        r, spring = 1.8, 2.5
        for k in range(12):
            bx = -1.65 + k * 0.3
            top = spring + math.sqrt(max(0.0, r * r - bx * bx)) - 0.05
            kit.add_box(bm, (cx + bx, fy - 0.22, top / 2), (0.06, 0.06, top), mi=4)
        for zz in (0.35, 1.2, 2.05, 2.9, 3.6):
            half = r if zz <= spring else math.sqrt(max(0.0, r * r - (zz - spring) ** 2))
            kit.add_box(bm, (cx, fy - 0.22, zz), (2 * half - 0.05, 0.06, 0.07), mi=4)
        # The emblem over the arch: a framed panel with a round boss.
        kit.add_box(bm, (cx, fy - 0.06, 5.95), (2.9, 0.12, 1.1), mi=0)
        c = bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=0.42, radius2=0.42, depth=0.16)
        bmesh.ops.transform(bm, matrix=Matrix.Translation((cx, fy - 0.16, 5.95)) @ Matrix.Rotation(math.pi / 2, 4, 'X'), verts=c['verts'])
    # The middle arch's lattice gates, folded back against the passage walls.
    for sx in (-1, 1):
        for k in range(8):
            kit.add_box(bm, (AX + sx * 2.33, fy + 0.5 + k * 0.32, 1.7), (0.06, 0.06, 3.4), mi=4)
        for zz in (0.3, 1.7, 3.3):
            kit.add_box(bm, (AX + sx * 2.33, fy + 1.62, zz), (0.06, 2.3, 0.07), mi=4)
    # Eight engaged columns (base, shaft, capital), and a plinth course along the foot of the face.
    for dx in (-13.8, -12.6, -5.6, -4.4, 4.4, 5.6, 12.6, 13.8):
        cx, cy = AX + dx, fy - 0.18
        kit.add_box(bm, (cx, cy, 0.18), (1.12, 1.12, 0.36), mi=0)
        _cyl(bm, cx, cy, 0.36, 0.62, 0.56, 0.48)
        _cyl(bm, cx, cy, 0.62, 7.0, 0.44, 0.39)
        _cyl(bm, cx, cy, 7.0, 7.22, 0.42, 0.52)
        kit.add_box(bm, (cx, cy, 7.38), (1.12, 1.12, 0.32), mi=0)
    for sx in (-1, 1):
        kit.add_box(bm, (AX + sx * 9.85, fy - 0.05, 0.25), (10.7, 0.12, 0.5), mi=0)
    # Architrave, frieze and cornice, standing forward over the columns' line; dentils under the
    # cornice; a blocking course over the side blocks.
    kit.add_box(ob, (AX, y - 0.32, 7.85), (2 * HW + 0.3, D + 0.65, 0.6), mi=0)
    kit.add_box(ob, (AX, y - 0.28, 8.3), (2 * HW + 0.1, D + 0.55, 0.3), mi=0)
    kit.add_box(ob, (AX, y - 0.38, 8.62), (2 * HW + 0.9, D + 1.2, 0.36), mi=0)
    for k in range(40):
        kit.add_box(ob, (AX - HW + 0.4 + k * 0.76, fy - 0.68, 8.4), (0.34, 0.25, 0.18), mi=0)
    kit.add_box(ob, (AX, y, 9.05), (2 * HW - 0.4, D - 0.6, 0.5), mi=0)
    # The attic: a long block with the characters, a smaller one over it, each capped.
    kit.add_box(ob, (AX, y, 9.65), (13.2, 6.0, 1.6), mi=0)
    kit.add_box(ob, (AX, y, 10.5), (13.6, 6.4, 0.18), mi=0)
    kit.add_box(ob, (AX, y, 11.35), (6.6, 4.4, 1.7), mi=0)
    kit.add_box(ob, (AX, y, 12.25), (7.0, 4.8, 0.2), mi=0)
    # 總統府 in gold, read right to left: the photograph shows 府 on the left.
    # Set one by one, 2.5 m apart, as wide apart as in the photograph (the plaque helper's own spacing
    # bunched them into the middle of the attic).
    for dx, ch in ((-2.5, '府'), (0.0, '統'), (2.5, '總')):
        if not xw._plaque_text(overhead, Matrix.Translation((AX + dx, y - 3.03, 9.75)), 'Gate inscription', text=ch, size=2.1):
            kit.add_box(ob, (AX + dx, y - 3.02, 9.75), (1.1, 0.1, 1.1), mi=2)
    _cyl(ob, AX, y, 12.35, 21.0, 0.12, 0.05, seg=8, mi=3)                  # flagpole
    kit.PALETTE.setdefault('iron_gate', '#2E3336')
    kit.mesh_object('Gate overhead', ob, overhead, ['palace_stone', 'opening', 'gold', 'granite', 'iron_gate'])
    kit.mesh_object('Gate vault', vb, overhead, ['palace_stone'])
    for sx in (-1, 1):
        _lion(bm, AX + sx * 16.6, fy - 1.6, 3, mirror=sx)
    kit.mesh_object('Presidential Palace gate', bm, coll, ['palace_stone', 'opening', 'gold', 'granite', 'iron_gate'])
    # The walls either side, from the gate's ends to the courtyard walls, with a tiled coping, and
    # clipped evergreen shrubs in front of them (the photograph's left side; their number is ours).
    wb = bmesh.new()
    for sx in (-1, 1):
        x0, x1 = AX + sx * HW, AX + sx * 32.5
        kit.add_box(wb, ((x0 + x1) / 2, y - 1.0, 1.8), (abs(x1 - x0), 0.8, 3.6), mi=0)
        kit.add_box(wb, ((x0 + x1) / 2, y - 1.0, 3.72), (abs(x1 - x0), 1.2, 0.24), mi=1)
        for k in range(5):
            _cyl(wb, AX + sx * (17.8 + k * 3.3), y - 2.6, 0.0, 2.5, 0.95, 0.85, seg=10, mi=2)
            _ball(wb, (AX + sx * (17.8 + k * 3.3), y - 2.6, 2.5), 0.88, 2, 1, scale=(1, 1, 0.5))
    kit.mesh_object('Gate side walls', wb, coll, ['courtyard_wall', 'tile_dark', 'hedge'])


def _ribbon(bm, uv, pts, width, mi, lift):
    """A strip along a polyline: UV u = metres along, v = metres across (centre 0), as the city's
    roads (blender/build_core.py), so the web shader paints the lanes."""
    left = ac.polyline_offset(pts, width / 2)
    right = ac.polyline_offset(pts, -width / 2)
    runs = [0.0]
    for a, b in zip(pts, pts[1:]):
        runs.append(runs[-1] + math.dist(a, b))
    vs = [(bm.verts.new((l.x, l.y, Z + lift)), bm.verts.new((r.x, r.y, Z + lift))) for l, r in zip(left, right)]
    for i in range(1, len(vs)):
        f = bm.faces.new((vs[i - 1][1], vs[i][1], vs[i][0], vs[i - 1][0]))
        f.material_index = mi
        for loop, (u, v) in zip(f.loops, ((runs[i - 1], -width / 2), (runs[i], -width / 2), (runs[i], width / 2), (runs[i - 1], width / 2))):
            loop[uv].uv = (u, v)


def build_street(coll):
    """Changjiang Road 长江路 before the gate (OSM way 318198216, secondary; it maps no lanes or
    width): a carriageway 20 m wide (two lanes each way and the cycle lanes: ours, from its look
    in photographs) and a pavement either side. The gate stands back from the kerb behind its own
    forecourt (OSM footway 532885964 runs from the kerb to the gate)."""
    way = next(w for w in F['ways'] if w['id'] == 318198216)
    pts = [tuple(p) for p in way['pts'] if PATCH[0][0] + 12 < p[0] < PATCH[0][1] - 12]
    fine = []
    for a, b in zip(pts, pts[1:]):
        k = max(1, int(math.dist(a, b) / 10))
        fine += [(a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k) for i in range(k)]
    fine.append(pts[-1])
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UVMap')
    # Lifts well clear of the plaza: 3 cm vanished in the export's quantisation and the two fought.
    _ribbon(bm, uv, fine, 20.0, 0, 0.15)
    for side in (-1, 1):
        _ribbon(bm, uv, [(v.x, v.y) for v in ac.polyline_offset(fine, side * 12.5)], 5.0, 1, 0.3)
    kit.PALETTE.update({'road_city': '#55585A', 'sidewalk': '#B3AC9E'})
    kit.mesh_object('Changjiang Road', bm, coll, ['road_city', 'sidewalk'])


def build_courts(coll):
    """The axis inside the gate: paved courts, side wings and the great hall 大堂; the second court
    and halls; then the Zichao Building at the north end."""
    bm = bmesh.new()
    kit.add_box(bm, (AX, -40.0, -0.15), (60.0, 220.0, 0.3), mi=0)            # axis paving
    # Grey courtyard walls separating the axis from the gardens.
    for s in (-1, 1):
        kit.add_box(bm, (AX + s * 32.0, -40.0, 2.0), (1.0, 220.0, 4.0), mi=1)
    kit.mesh_object('Palace courts', bm, coll, ['paving', 'courtyard_wall'])
    gh = building('大堂')['pts']
    c, w, d, a = ac.oriented_box(gh)
    oc.hall('Great Hall', coll, (AX, -62.0, Z), max(w, 32.0), max(d, 17.0), 6.5, walls='timber_dark', roof='tile_dark',
            gable=0.45, plinth=0.8)
    # Side wings along the first court: Qing-style, low, grey roofs.
    for s in (-1, 1):
        for k, y in enumerate((-125.0, -100.0)):
            oc.hall(f'East-west wing {s}{k}', coll, (AX + s * 24.0, y, Z), 18.0, 9.0, 4.6, walls='timber_dark',
                    yaw=s * math.pi / 2, columns=True)
    oc.hall('Second Hall', coll, (AX, -10.0, Z), 26.0, 14.0, 5.6, walls='timber_dark', roof='tile_dark', gable=0.45)
    # 子超楼: ochre brick, five storeys, a cream central bay of loggias over a wide stair, flat roof.
    zb = bmesh.new()
    zc = Vector((15.5, 68.5))
    kit.add_box(zb, (zc.x, zc.y, 9.5), (33.0, 22.0, 19.0), mi=0)
    kit.add_box(zb, (zc.x, zc.y - 0.4, 11.0), (11.0, 22.4, 22.0), mi=1)       # central bay, a storey higher
    for f in range(5):
        zf = 1.8 + f * 3.8
        for k in range(8):
            x = zc.x - 15.0 + k * 4.3
            if abs(x - zc.x) < 5.0:
                continue
            kit.add_box(zb, (x, zc.y - 11.05, zf), (1.5, 0.12, 2.0), mi=2)
        kit.add_box(zb, (zc.x, zc.y - 11.66, zf), (8.4, 0.12, 2.4), mi=2)     # loggia openings, on the bay's face
    kit.add_box(zb, (zc.x, zc.y, 19.2), (33.6, 22.6, 0.4), mi=1)              # parapet
    kit.stair_flight(zb, (zc.x, zc.y - 20.0, Z), 14.0, 9, 1.4 / 9, 0.9, mi=3)
    kit.mesh_object('Zichao Building', zb, coll, ['zichao_brick', 'zichao_cream', 'opening', 'granite'])
    # Executive Yuan blocks to the east: grey three-storey western buildings.
    for nm in ('行政院北楼', '行政院南楼'):
        b = building(nm)
        c, w, d, a = ac.oriented_box(b['pts'])
        bx = bmesh.new()
        M = Matrix.Translation((c[0], c[1], 0)) @ Matrix.Rotation(a, 4, 'Z')
        kit.add_box(bx, (0, 0, 6.0), (w, d, 12.0), mi=0, matrix=M)
        for f in range(3):
            for k in range(max(2, int(w / 4))):
                kit.add_box(bx, (-w / 2 + 2 + k * 4, -d / 2 - 0.06, 2 + f * 3.8), (1.4, 0.12, 2.0), mi=1, matrix=M)
        kit.mesh_object(nm, bx, coll, ['courtyard_wall', 'opening'])


def build_garden(coll, protos, trees):
    """煦园: Taiping Lake, the marble boat at its south end, the waterside pavilion at the north,
    Sun Yat-sen's office (a two-storey yellow western house), willows and rockery."""
    ac.polygon_mesh('Taiping Lake', coll, [lake], Z - 0.35, 'water')
    bm = bmesh.new()
    # Stone edging round the lake.
    for a, b in zip(lake, lake[1:]):
        a, b = Vector(a), Vector(b)
        L = (b - a).length
        if L < 0.2:
            continue
        mid = (a + b) / 2
        R = Matrix.Translation((mid.x, mid.y, Z - 0.4)) @ Matrix.Rotation(math.atan2(b.y - a.y, b.x - a.x), 4, 'Z')
        kit.add_box(bm, (0, 0, 0), (L + 0.1, 0.9, 1.0), mi=0, matrix=R)
    kit.mesh_object('Lake edging', bm, coll, ['canal_stone'])
    # The marble boat: a stone hull, a timber cabin with lattice, two stepped grey roofs.
    ys = [p[1] for p in lake]
    xs = [p[0] for p in lake]
    bx = (min(xs) + max(xs)) / 2
    by = min(ys) + 14.0
    hb = bmesh.new()
    kit.add_box(hb, (bx, by, Z + 0.2), (5.0, 14.0, 1.4), mi=0)
    kit.add_box(hb, (bx, by + 7.6, Z + 0.4), (3.0, 2.0, 1.0), mi=0)          # bow
    kit.add_box(hb, (bx, by - 2.0, Z + 2.2), (4.2, 7.0, 2.6), mi=1)
    kit.add_box(hb, (bx, by + 3.4, Z + 1.9), (4.2, 3.6, 2.0), mi=1)
    for k in range(5):
        kit.add_box(hb, (bx - 2.12, by - 5 + k * 1.6, Z + 2.3), (0.08, 1.1, 1.4), mi=2)
        kit.add_box(hb, (bx + 2.12, by - 5 + k * 1.6, Z + 2.3), (0.08, 1.1, 1.4), mi=2)
    kit.mesh_object('Marble boat', hb, coll, ['granite', 'timber_dark', 'opening'])
    kit.curved_roof('Marble boat roof', coll, (bx, by - 2.0, Z + 3.5), 2.8, 4.2, 1.2, lift=0.3, ridge_ratio=0.9,
                    material='tile_dark', ridge_material='tile_dark')
    kit.curved_roof('Marble boat front roof', coll, (bx, by + 3.4, Z + 2.9), 2.6, 2.2, 0.9, lift=0.25, ridge_ratio=0.9,
                    material='tile_dark', ridge_material='tile_dark')
    # Waterside pavilion at the north end of the lake.
    oc.pagoda('Waterside pavilion', coll, (bx, max(ys) + 4.0, Z), levels=1, r0=3.0, r_top=3.0, level_h=3.6, sides=4,
              walls='vermilion', trim='vermilion', roof='tile_dark', podium_r=4.0, spire=1.0)
    # Sun Yat-sen's office: a two-storey yellow western house with a veranda.
    b = building('孙中山临时大总统办公室')
    c, w, d, a = ac.oriented_box(b['pts'])
    so = bmesh.new()
    M = Matrix.Translation((c[0], c[1], 0)) @ Matrix.Rotation(a, 4, 'Z')
    kit.add_box(so, (0, 0, 4.0), (w, d, 8.0), mi=0, matrix=M)
    kit.add_box(so, (0, -d / 2 - 1.2, 3.8), (w, 2.4, 0.3), mi=1, matrix=M)   # veranda floor
    for k in range(7):
        kit.add_box(so, (-w / 2 + 1 + k * (w - 2) / 6, -d / 2 - 2.3, 1.9), (0.35, 0.35, 3.8), mi=1, matrix=M)
    kit.mesh_object('Sun Yat-sen office', so, coll, ['ochre', 'whitewash'])
    r = kit.curved_roof('Office roof', coll, (0, 0, 0), w / 2 + 1.2, d / 2 + 1.6, 3.0, lift=0.2, ridge_ratio=0.7,
                        material='roof_grey', ridge_material='roof_grey')
    r.matrix_world = M @ Matrix.Translation((0, 0, 8.0)) @ r.matrix_world
    # Willows and garden trees round the lake.
    n = 0
    for a2, b2 in zip(lake, lake[1:]):
        a2, b2 = Vector(a2), Vector(b2)
        L = (b2 - a2).length
        k = 0.0
        while k < L:
            p = a2.lerp(b2, k / max(L, 1e-6))
            q = p + Vector((-(b2 - a2).y, (b2 - a2).x)).normalized() * 3.0
            if lake_mask.at(q.x, q.y):
                q = p - Vector((-(b2 - a2).y, (b2 - a2).x)).normalized() * 3.0
            # Keep the boat, its viewing spot and the benches open (willows once hid the boat).
            if not lake_mask.at(q.x, q.y) and (q - Vector((bx, by))).length > 9 and                     all((q - Vector((bx + dx, by + dy))).length > 11 for dx, dy in ((8, -12), (9, 4), (12, 22), (12, -16))):
                kit.place(protos['willow' if rnd.random() < 0.6 else 'broadleaf'], trees, (q.x, q.y, Z), rnd.uniform(0, 6.28),
                          rnd.uniform(0.85, 1.15))
                n += 1
            k += 8.0
    return n, (bx, by)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    root = bpy.data.collections.new('Palace')
    scene.collection.children.link(root)
    c = {n: collection(n, root) for n in ('Ground', 'Water', 'Buildings', 'Overhead', 'Garden', 'City', 'Gates', 'Trees', 'Prototypes', 'Markers')}
    protos = oc.extra_prototypes(c['Prototypes'], kit.tree_prototypes(c['Prototypes']))
    ac.terrain_patch('Terrain palace', c['Ground'], PATCH[0], PATCH[1], ground, ['lawn', 'canal_stone', 'paving'])
    kit.PALETTE.setdefault('city_ground', '#A8A68C')
    ac.outer_apron('Terrain outer', c['Ground'], A, (PATCH,), lambda x, y: Z, material='city_ground')
    build_gate(c['Buildings'], c['Overhead'])
    build_street(c['Ground'])
    build_courts(c['Buildings'])
    trees, boat = build_garden(c['Garden'], protos, c['Trees'])
    skip = {'大堂', '总统府门楼', '总统府文书局办公楼子超楼', '孙中山临时大总统办公室', '行政院北楼', '行政院南楼'}
    sky = ac.Mask(ac.skyline_polys(A.meta['origin_wgs84']), A.extent, 6.0)

    def keep(x, y):
        inside = PATCH[0][0] + 10 < x < PATCH[0][1] - 10 and PATCH[1][0] + 10 < y < PATCH[1][1] - 10
        return not (-150 < x < 160 and -170 < y < 150) and not sky.at(x, y) and (not inside or abs(x) > 140 or abs(y) > 160)
    _, blocks = ac.city_blocks('City blocks', c['City'], [b for b in F['buildings'] if b['name'] not in skip],
                               lambda x, y: Z, keep)
    kinds = ['broadleaf', 'broadleaf_sun', 'broadleaf_shade', 'cedar']
    trees += ac.scatter(protos, c['Trees'], rnd, kinds, 260, (-140.0, 150.0), (-150.0, 140.0),
                        lambda x, y: (x < -26 or x > 45) and not lake_mask.distance_ok(x, y, 0) is False and
                        not any(abs(x - bx) < 20 and abs(y - by_) < 20 for bx, by_ in ((15.5, 68.5), (-112, 2), (103, 36), (95, -5))),
                        zground)
    # Markers: across Changjiang Road from the gate, where the photograph was taken; the boat; the Zichao Building; a bench by the lake.
    ac.add_point(c['Markers'], 'Spawn palace', (AX, -205.0, Z), (AX, -152.0, Z + 7))
    ac.add_point(c['Markers'], 'Spawn garden', (boat[0] + 8, boat[1] - 12, Z), (boat[0], boat[1], Z + 2))
    ac.add_point(c['Markers'], 'Spawn zichao', (15.5, 20.0, Z), (15.5, 68.5, Z + 12))
    ac.add_point(c['Markers'], 'Seat garden-0', (boat[0] + 9, boat[1] + 4, Z), (boat[0], boat[1], Z + 1))
    ac.add_point(c['Markers'], 'Seat garden-1', (boat[0] + 12, boat[1] + 22, Z), (boat[0] - 4, boat[1] + 30, Z + 1))
    scene['origin_wgs84'] = list(A.meta['origin_wgs84'])
    scene['base_z'] = A.base
    ac.lookdev(scene)
    cams = {
        'gate': ac.camera(scene, 'Cam gate', (AX + 12, -205.0, 1.7), (AX, -152.0, 7.0), 32),
        'zichao': ac.camera(scene, 'Cam zichao', (15.5, 18.0, 1.7), (15.5, 68.5, 10.0), 34),
        'boat': ac.camera(scene, 'Cam boat', (boat[0] + 12, boat[1] - 16, 1.7), (boat[0], boat[1], 1.5), 34),
        'aerial': ac.camera(scene, 'Cam aerial', (180, -360, 160), (0, -20, 0), 30),
    }
    OUT_BLEND.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT_BLEND))
    print('BUILD', {'trees': trees, 'blocks': blocks, 'boat': [round(v, 1) for v in boat], 'objects': len(bpy.data.objects)}, flush=True)
    if RENDER:
        ac.render_views(scene, cams, RENDERS, 'lookdev')


main()
