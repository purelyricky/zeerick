import json, math, os, subprocess, sys
try:
    import FreeCAD as A, Part
except ImportError:
    r = subprocess.run(['freecadcmd', os.path.abspath(__file__)])
    sys.exit(0 if r.returncode == 0 and all(os.path.isfile('/app/' + n) for n in ('part.FCStd', 'part.py', 'scene.FCStd', 'rules.json')) else 1)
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
arm_z0, arm_z1 = (2.9, 4.0)
shell_z0 = -1.2
shape = sector(inner, inner + 1.0, start, end, min(shell_z0, arm_z0), max(arm_z1, 1.2))
shape = shape.fuse(collar(2.6, 4.2, arm_z0, arm_z1))
for angle in (45, 135):
    shape = shape.fuse(spoke(angle, 3.5, inner + 0.3, 2.0, arm_z0, arm_z1))
save(shape)

def pulley_solid():
    def ring(ro, ri, half):
        base = V(0, 0, -half)
        return Part.makeCylinder(ro, 2 * half, base).cut(Part.makeCylinder(ri, 2 * half, base))
    body = ring(4.5, 2.6, 2.5).fuse(ring(10.5, 4.5, 0.8)).fuse(ring(14.0, 10.5, 1.5))
    # Groove: round floor (bottom radius 12.0, floor radius 0.9) opening straight out to the rim.
    floor = Part.makeTorus(12.9, 0.9)
    return body.cut(floor).cut(ring(14.5, 12.9, 0.9)).removeSplitter()

# Installation reference and requirement list kept beside the answer.
scene = A.newDocument('Installation')
scene.addObject('Part::Feature', 'Pulley').Shape = pulley_solid()
scene.recompute()
scene.saveAs('/app/scene.FCStd')
with open('/app/rules.json', 'w') as f:
    json.dump({'requirements': [{'name': n, 'weight': w} for n, w in (
        ('entry_cover', 2), ('wrap_cover', 1), ('exit_cover', 2), ('cable_clearance', 2),
        ('pulley_clearance', 2), ('spindle_clearance', 1), ('mounted', 1))]}, f, indent=1)
