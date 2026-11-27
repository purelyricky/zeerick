import json, math, os, subprocess, sys
try:
    import FreeCAD as A, Part
except ImportError:
    r = subprocess.run(['freecadcmd', os.path.abspath(__file__)])
    sys.exit(0 if r.returncode == 0 and all(os.path.isfile('/app/' + n) for n in ('part.FCStd', 'part.py', 'scene.FCStd', 'rules.json')) else 1)
V = A.Vector

# Joint (joint.step and notes): members 4 +/-0.15, 10 +/-0.3, 4 +/-0.15; structure face at z = 32.5
T_MIN, T_NOM, T_MAX = 17.4, 18.0, 18.6
STRUCTURE_Z, STRUCTURE_GAP = 32.5, 0.5
WASHER, COUNTERSUNK = 1.2, 2.0
NUT, SLOT, PIN = 7.5, 3.6, 2.0
PITCH, FILLET = 1.0, 0.8

# Washer count under the nut: the lowest that keeps the full body through the joint
# and still leaves two pitches of runout clear of the nut.
n = next(k for k in range(6) if T_MIN + k * WASHER - 2 * PITCH >= T_MAX)
shoulder_window = (T_MAX, T_MIN + n * WASHER - 2 * PITCH)
tip_window = (T_MAX + n * WASHER + NUT + 2 * PITCH, STRUCTURE_Z - STRUCTURE_GAP)
pin_window = (T_MAX + n * WASHER + NUT - SLOT + PIN / 2, T_MIN + n * WASHER + NUT - PIN / 2)


def mid(window):
    return round((window[0] + window[1]) / 2, 3)


def blank(head_face, shoulder, tip, fillet=FILLET, head_r=7.0, thread_r=3.4, head_chamfer=0.0, tip_chamfer=0.0):
    z0 = head_face - 4.0
    P = lambda r, z: V(r, 0, z)
    edges = []

    def line(a, b):
        edges.append(Part.makeLine(a, b))
        return b

    p = P(0, z0)
    p = line(p, P(head_r - head_chamfer, z0))
    if head_chamfer:
        p = line(p, P(head_r, z0 + head_chamfer))
    p = line(p, P(head_r, head_face))
    if fillet:
        p = line(p, P(4 + fillet, head_face))
        c = fillet * math.sqrt(0.5)
        end = P(4, head_face + fillet)
        edges.append(Part.Arc(p, P(4 + fillet - c, head_face + fillet - c), end).toShape())
        p = end
    else:
        p = line(p, P(4, head_face))
    p = line(p, P(4, shoulder))
    p = line(p, P(thread_r, shoulder))
    p = line(p, P(thread_r, tip - tip_chamfer))
    if tip_chamfer:
        p = line(p, P(thread_r - tip_chamfer, tip))
    else:
        p = P(thread_r, tip)
    p = line(p, P(0, tip))
    line(p, P(0, z0))
    return Part.Solid(Part.Face(Part.Wire(edges)).revolve(V(0, 0, 0), V(0, 0, 1), 360))


def drill(shape, z, dia=2.2, angle=0.0):
    u = V(math.cos(math.radians(angle)), math.sin(math.radians(angle)), 0)
    return shape.cut(Part.makeCylinder(dia / 2, 16, V(-8 * u.x, -8 * u.y, z), u))


def save(shape):
    assert shape.isValid() and len(shape.Solids) == 1, 'bolt is not one valid solid'
    doc = A.newDocument('PivotBolt')
    doc.addObject('Part::Feature', 'Bolt').Shape = shape
    doc.recompute()
    doc.saveAs('/app/part.FCStd')
    with open(os.path.abspath(__file__)) as f:
        text = f.read()
    with open('/app/part.py', 'w') as g:
        g.write(text)

save(drill(blank(-COUNTERSUNK, mid(shoulder_window), mid(tip_window)), mid(pin_window)))
WEIGHTS = [('single_solid', 1), ('head_seat', 2), ('head_fillet', 1), ('body_grip', 2), ('runout_clear', 2), ('thread_length', 2), ('tip_clearance', 1), ('pin_lock', 3)]

def joint_solids():
    def plate(z0, t):
        base = V(0, 0, z0)
        return Part.makeCylinder(12, t, base).cut(Part.makeCylinder(4.05, t, base))
    return [plate(0, 4), plate(4, 10), plate(14, 4), Part.makeBox(30, 30, 3, V(-15, -15, 32.5))]

# Installation reference and requirement list kept beside the answer.
scene = A.newDocument('Joint')
for i, solid in enumerate(joint_solids()):
    scene.addObject('Part::Feature', 'Joint%d' % i).Shape = solid
scene.recompute()
scene.saveAs('/app/scene.FCStd')
with open('/app/rules.json', 'w') as f:
    json.dump({'requirements': [{'name': n, 'weight': w} for n, w in WEIGHTS]}, f, indent=1)
