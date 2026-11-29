"""Swap the Presidential Palace gate in an existing art-src/core.blend for the one in art-src/palace.blend.

    D:/soft/blender/blender.exe -b art-src/core.blend --python blender/core_patch_palace.py

The full core build (blender/build_core.py) appends the palace model's Buildings, Overhead and Garden
collections at the palace's origin. When only the gate changed, that build (two hours, over 6 GB) is
not needed: this removes the gate's old objects and links the new ones, placed by the same offset,
into the same collections (PalaceGate, PalaceGateOver, Overhead, Buildings), sets the palace stone's
colour, and saves. Everything else in the city stays as built.
"""
import sys
from pathlib import Path

import bpy
from mathutils import Matrix

sys.path.insert(0, str(Path(__file__).resolve().parent))
import kit  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
GATE = ('Presidential Palace gate', 'Gate overhead', 'Gate inscription', 'Gate vault', 'Gate side walls')


def base(name):
    return name.split('.')[0]


old = [o for o in bpy.data.objects if base(o.name) in GATE]
anchor = next(o for o in old if base(o.name) == 'Presidential Palace gate')
offset = anchor.matrix_world.to_translation().copy()     # the palace origin in the city (pal.x, pal.y, pal_z)
print('PATCH old', sorted(o.name for o in old), 'offset', [round(v, 2) for v in offset], flush=True)
for o in old:
    me = o.data
    bpy.data.objects.remove(o, do_unlink=True)
    if me is not None and me.users == 0:
        bpy.data.meshes.remove(me)

col = {c.name: c for c in bpy.data.collections}
with bpy.data.libraries.load(str(ROOT / 'art-src' / 'palace.blend')) as (src, dst):
    dst.objects = [n for n in src.objects if base(n) in GATE]
new = []
for o in dst.objects:
    if o is None or o.type != 'MESH':
        continue
    o.matrix_world = Matrix.Translation(offset) @ o.matrix_world
    b = base(o.name)
    target = {'Presidential Palace gate': 'PalaceGate', 'Gate overhead': 'PalaceGateOver', 'Gate inscription': 'PalaceGateOver',
              'Gate vault': 'Overhead', 'Gate side walls': 'Buildings'}[b]
    col[target].objects.link(o)
    new.append((o.name, target))
# The appended objects bring their own copies of the palette materials (palace_stone.001 and so on):
# point them at the city's, so each colour stays one material, and give the city's palace stone the
# colour the palace build now sets (blender/build_palace.py).
city = {}
for m in bpy.data.materials:
    if m.library is None and '.' not in m.name:
        city[m.name] = m
for o in dst.objects:
    if o is None or o.type != 'MESH':
        continue
    for i, m in enumerate(o.data.materials):
        if m is not None and base(m.name) in city and m is not city[base(m.name)]:
            o.data.materials[i] = city[base(m.name)]
stone = city.get('palace_stone')
if stone is not None:
    c = kit.srgb('#A8A190')
    stone.diffuse_color = c
    p = stone.node_tree.nodes.get('Principled BSDF') if stone.use_nodes and stone.node_tree else None
    if p:
        p.inputs['Base Color'].default_value = c
print('PATCH new', new, flush=True)
bpy.ops.wm.save_mainfile()
print('PATCH saved', flush=True)
