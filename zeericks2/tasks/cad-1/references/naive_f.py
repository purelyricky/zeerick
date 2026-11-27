# Mistake: sets the collar and support arms 0.1 mm above the rotating flange face, fouling the pulley.
import json, math, os, subprocess, sys
try:
    import FreeCAD as A, Part
except ImportError:
    r = subprocess.run(['freecadcmd', os.path.abspath(__file__)])
    sys.exit(0 if r.returncode == 0 and all(os.path.isfile('/app/' + n) for n in ('part.FCStd', 'part.py')) else 1)
V = A.Vector

CABLE_D = 1.6
GROOVE_BOTTOM = 12.0   # read from pulley.step
FLANGE_RADIUS = 14.0   # read from pulley.step
R = GROOVE_BOTTOM + CABLE_D / 2          # cable centreline on the pulley
FAIRLEAD = (-4.0, -40.0)
BELLCRANK = [(9.0, -40.0), (16.0, -39.0), (2.0, -40.0)]   # neutral and the two ends of travel


def leaves_at(point, side):
    """Polar angle at which the straight run to this point leaves the pulley, cable passing over +Y."""
    x, y = point
    return math.degrees(math.atan2(y, x) + side * math.acos(R / math.hypot(x, y)))


theta_a = leaves_at(FAIRLEAD, -1) % 360
theta_b = [leaves_at(p, +1) for p in BELLCRANK]


def sector(ri, ro, start, end, z0, z1):
    base = V(0, 0, z0)
    ring = Part.makeCylinder(ro, z1 - z0, base, V(0, 0, 1), end - start).cut(
        Part.makeCylinder(ri, z1 - z0, base, V(0, 0, 1), end - start))
    ring.rotate(V(0, 0, 0), V(0, 0, 1), start)
    return ring


def collar(bore, ro, z0, z1):
    base = V(0, 0, z0)
    return Part.makeCylinder(ro, z1 - z0, base).cut(Part.makeCylinder(bore, z1 - z0, base))


def spoke(angle, r0, r1, width, z0, z1):
    box = Part.makeBox(r1 - r0, width, z1 - z0, V(r0, -width / 2, z0))
    box.rotate(V(0, 0, 0), V(0, 0, 1), angle)
    return box


def save(shape):
    shape = shape.removeSplitter()
    assert shape.isValid() and len(shape.Solids) == 1, 'keeper is not one valid solid'
    doc = A.newDocument('CableKeeper')
    doc.addObject('Part::Feature', 'Keeper').Shape = shape
    doc.recompute()
    doc.saveAs('/app/part.FCStd')
    with open(os.path.abspath(__file__)) as f:
        text = f.read()
    with open('/app/part.py', 'w') as g:
        g.write(text)

start = min(theta_b) - 1
end = theta_a + 3
inner = 15.15          # clears every run position and still less than a cable diameter off the flange
arm_z0, arm_z1 = (1.6, 4.0)
shell_z0 = -1.2
shape = sector(inner, inner + 1.0, start, end, min(shell_z0, arm_z0), max(arm_z1, 1.2))
shape = shape.fuse(collar(2.6, 4.2, arm_z0, arm_z1))
for angle in (45, 135):
    shape = shape.fuse(spoke(angle, 3.5, inner + 0.3, 2.0, arm_z0, arm_z1))
save(shape)
