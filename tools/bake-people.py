"""Walkers' figures for the crowds (src/world-people.js): Quaternius's Ultimate Animated Character Pack
(CC0 1.0, quaternius.com, downloaded 5 Dec 2026), its everyday people only, baked to poses.

    D:/soft/blender/blender.exe -b --factory-startup --python tools/bake-people.py -- <pack glTF folder>

Each character (about 6,500 triangles, skinned) is simplified to about 1,500 triangles on its rest
mesh, then its Walk cycle is sampled at FRAMES poses; the browser blends between them on the GPU.
The pack's skin is near-black with white "Face" details (its game style): the skin is marked so the
browser gives each walker a natural skin tone, the face details are drawn dark (eyes and brows), and
the shirt is marked for a per-walker shade. Writes public/scenes/people/people.json and people.bin:

    people.bin  for each character: FRAMES x vertices x 3 Uint16 positions over the box [lo, hi]
                (three.js axes, metres, feet at y 0, facing +z), then vertices x 4 Uint8 (r, g, b, role:
                0 cloth, 1 skin, 2 shirt), triangles unindexed (three vertices each).
"""
import json
import math
import pathlib
import struct
import sys

import bpy

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'scenes' / 'people'
SRC = pathlib.Path(sys.argv[sys.argv.index('--') + 1])
CHARACTERS = ['Casual_Male', 'Casual_Female', 'Casual2_Male', 'Casual2_Female', 'Casual3_Male', 'Casual3_Female',
              'OldClassy_Male', 'OldClassy_Female', 'Suit_Male', 'Worker_Female']
FRAMES = 8
TARGET_TRIS = 2500                # 1,500 tore the legs and boots into jagged edges (the owner's shot, 6 Dec)
HEIGHT = 1.7                     # metres, after scaling (the walkers' own model is about 1.7 m)
DARK = (0.12, 0.10, 0.09)


def srgb(c):
    """glTF base colours are linear; the browser's vertex colours here are taken as sRGB bytes."""
    return [round(255 * (12.92 * v if v <= 0.0031308 else 1.055 * v ** (1 / 2.4) - 0.055)) for v in c[:3]]


def bake(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(SRC / f'{name}.gltf'))
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    mesh = next(o for o in bpy.data.objects if o.type == 'MESH')
    tris0 = sum(len(p.vertices) - 2 for p in mesh.data.polygons)
    # Simplify the rest mesh (vertex groups kept), before the armature, so every pose shares one topology.
    bpy.context.view_layer.objects.active = mesh
    mesh.select_set(True)
    dec = mesh.modifiers.new('decimate', 'DECIMATE')
    dec.ratio = min(1.0, TARGET_TRIS / max(1, tris0))
    while mesh.modifiers.find('decimate') > 0:
        bpy.ops.object.modifier_move_up(modifier='decimate')
    bpy.ops.object.modifier_apply(modifier='decimate')
    # Triangles fixed once, on the rest mesh: left as quads, each pose split them its own way and the
    # browser's blend between poses tore the figures apart (the shot of 5 Dec).
    tri = mesh.modifiers.new('triangulate', 'TRIANGULATE')
    while mesh.modifiers.find('triangulate') > 0:
        bpy.ops.object.modifier_move_up(modifier='triangulate')
    bpy.ops.object.modifier_apply(modifier='triangulate')
    # The Walk cycle.
    walk = bpy.data.actions['Walk']
    arm.animation_data.action = walk
    if hasattr(arm.animation_data, 'action_slot') and getattr(walk, 'slots', None):
        arm.animation_data.action_slot = walk.slots[0]
    f0, f1 = walk.frame_range
    scene = bpy.context.scene
    mats = [m for m in mesh.data.materials]
    colours = []
    for m in mats:
        nm = (m.name or '').split('.')[0]
        bsdf = m.node_tree.nodes.get('Principled BSDF') if m.use_nodes and m.node_tree else None
        c = list(bsdf.inputs['Base Color'].default_value) if bsdf else list(m.diffuse_color)
        role = 1 if nm == 'Skin' else 2 if nm == 'Shirt' else 0
        rgb = [200, 160, 130] if role == 1 else srgb(DARK) if nm == 'Face' else srgb(c)
        colours.append(rgb + [role])
    poses = []
    for k in range(FRAMES):
        scene.frame_set(int(round(f0 + (f1 - f0) * k / FRAMES)))
        dg = bpy.context.evaluated_depsgraph_get()
        ev = mesh.evaluated_get(dg)
        me = ev.to_mesh()
        me.calc_loop_triangles()
        M = mesh.matrix_world
        pts, cols = [], []
        for t in me.loop_triangles:
            for li in t.loops:
                v = M @ me.vertices[me.loops[li].vertex_index].co
                pts.append((v.x, v.z, -v.y))           # Blender z-up to three.js y-up
            if k == 0:
                cols += [colours[t.material_index]] * 3
        if k == 0:
            vcols = cols
        ev.to_mesh_clear()
        poses.append(pts)
    # Feet on y 0, scaled to HEIGHT, centred on x and z; facing: the toes' side (y low, z the far side)
    # is checked in the browser, where the model is turned if it walks backwards.
    ys = [p[1] for p in poses[0]]
    lo_y, hi_y = min(ys), max(ys)
    s = HEIGHT / (hi_y - lo_y)
    cx = sum(p[0] for p in poses[0]) / len(poses[0])
    cz = sum(p[2] for p in poses[0]) / len(poses[0])
    # Each pose's lowest point on the ground: set once from the first, the feet hovered in the others.
    poses = [[((x - cx) * s, (y - min(q[1] for q in pose)) * s, (z - cz) * s) for x, y, z in pose] for pose in poses]
    return {'name': name, 'tris0': tris0, 'tris': len(poses[0]) // 3, 'poses': poses, 'colours': vcols,
            'frames': [round(f0 + (f1 - f0) * k / FRAMES) for k in range(FRAMES)], 'range': [f0, f1]}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    out = [bake(n) for n in CHARACTERS]
    lo = [min(p[i] for c in out for pose in c['poses'] for p in pose) for i in range(3)]
    hi = [max(p[i] for c in out for pose in c['poses'] for p in pose) for i in range(3)]
    blob = bytearray()
    meta = {'source': 'Quaternius, Ultimate Animated Character Pack (CC0 1.0), quaternius.com; baked by tools/bake-people.py',
            'frames': FRAMES, 'lo': lo, 'hi': hi, 'characters': []}
    for c in out:
        n = len(c['poses'][0])
        meta['characters'].append({'name': c['name'], 'vertices': n, 'offset': len(blob), 'tris': c['tris'], 'from': c['tris0'],
                                   'walk': c['range']})
        for pose in c['poses']:
            for p in pose:
                blob += struct.pack('<3H', *[max(0, min(65535, round((p[i] - lo[i]) / ((hi[i] - lo[i]) or 1) * 65535))) for i in range(3)])
        for col in c['colours']:
            blob += struct.pack('<4B', *col)
        while len(blob) % 4:
            blob += b'\0'
    (OUT / 'people.bin').write_bytes(bytes(blob))
    (OUT / 'people.json').write_text(json.dumps(meta, indent=1), encoding='utf-8')
    print('PEOPLE', [(c['name'], c['tris0'], c['tris']) for c in out], 'bytes', len(blob), flush=True)


main()
