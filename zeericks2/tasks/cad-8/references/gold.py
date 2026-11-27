import json, math, os, subprocess, sys
try:
    import FreeCAD as A, Part
except ImportError:
    r = subprocess.run(['freecadcmd', os.path.abspath(__file__)])
    sys.exit(0 if r.returncode == 0 and all(os.path.isfile('/app/' + n) for n in ('part.FCStd', 'part.py', 'scene.FCStd', 'rules.json')) else 1)
V = A.Vector
def structure_solids():
    shaft = Part.makeCylinder(5, 24, V(0, 0, -12))
    for z0 in (-9, 3):
        shaft = shaft.fuse(Part.makeCylinder(7, 6, V(0, 0, z0)).cut(Part.makeCylinder(5, 6, V(0, 0, z0))))
    anchor = Part.makeCylinder(2, 24, V(-80, 30, -12))
    box = Part.makeBox(30, 14, 20, V(-35, 48, -10))
    return [shaft.removeSplitter(), anchor, box]


def arm(px, py, hub_r=8.0, pin_r=5.0, t=5.0, bore=10.0, hole=4.0):
    """Tapered lever: round hub end, round pin end, joined by their common tangents."""
    d = math.hypot(px, py)
    base = math.atan2(py, px)
    spread = math.acos((hub_r - pin_r) / d)
    def at(cx, cy, r, a):
        return V(cx + r * math.cos(a), cy + r * math.sin(a), -t / 2.0)
    h1, h2 = at(0, 0, hub_r, base + spread), at(0, 0, hub_r, base - spread)
    p1, p2 = at(px, py, pin_r, base + spread), at(px, py, pin_r, base - spread)
    edges = [Part.makeLine(h2, p2),
             Part.Arc(p2, at(px, py, pin_r, base), p1).toShape(),
             Part.makeLine(p1, h1),
             Part.Arc(h1, at(0, 0, hub_r, base + math.pi), h2).toShape()]
    solid = Part.Face(Part.Wire(edges)).extrude(V(0, 0, t))
    solid = solid.cut(Part.makeCylinder(bore / 2.0, 20, V(0, 0, -10)))
    return solid.cut(Part.makeCylinder(hole / 2.0, 20, V(px, py, -10)))



def save(shape):
    assert shape.isValid() and len(shape.Solids) == 1, 'part is not one valid solid'
    doc = A.newDocument('Answer')
    doc.addObject('Part::Feature', 'Arm').Shape = shape
    doc.recompute()
    doc.saveAs('/app/part.FCStd')
    with open(os.path.abspath(__file__)) as f:
        text = f.read()
    with open('/app/part.py', 'w') as g:
        g.write(text)

save(arm(35.5, 9.0))

# Installation reference and requirement list kept beside the answer.
scene = A.newDocument('Scene')
for i, solid in enumerate(structure_solids()):
    scene.addObject('Part::Feature', 'Ref%d' % i).Shape = solid
scene.recompute()
scene.saveAs('/app/scene.FCStd')
with open('/app/rules.json', 'w') as f:
    json.dump({'requirements': [{'name': n, 'weight': w} for n, w in [('arm_part', 1), ('holes_edge', 1), ('static_margin', 3), ('holding_margin', 2), ('stop_load', 2), ('collar_clear', 1), ('travel_clear', 2)]]}, f, indent=1)
