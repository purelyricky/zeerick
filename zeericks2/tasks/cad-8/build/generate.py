"""Writes the hinge spring arm package into ./out at form paths."""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import common as C

put = C.writer(os.path.join(HERE, "out"))

STRUCTURE = '''def structure_solids():
    shaft = Part.makeCylinder(5, 24, V(0, 0, -12))
    for z0 in (-9, 3):
        shaft = shaft.fuse(Part.makeCylinder(7, 6, V(0, 0, z0)).cut(Part.makeCylinder(5, 6, V(0, 0, z0))))
    anchor = Part.makeCylinder(2, 24, V(-80, 30, -12))
    box = Part.makeBox(30, 14, 20, V(-35, 48, -10))
    return [shaft.removeSplitter(), anchor, box]
'''

LIBRARY = STRUCTURE + '''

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

'''

CHECKS = [
    ("arm_part", 1, "The answer is one flat arm on the hinge shaft with a spring pin hole."),
    ("holes_edge", 1, "Both holes keep the material around them that the notes require."),
    ("static_margin", 3, "The static torque margin is positive over the full travel."),
    ("holding_margin", 2, "The deployed holding torque margin is positive."),
    ("stop_load", 2, "The strongest springs stay within the stop rating."),
    ("collar_clear", 1, "The spring bodies clear the hinge collars over the travel."),
    ("travel_clear", 2, "The arm clears the fixed structure over the travel."),
]

# Pin positions: reference (35.5, 9.0). Each wrong position breaks one limit only.
WRONG = {
    "naive_a": ("Sizes the lever with unfactored resisting torques and loses static margin once factors apply.",
                "save(arm(28.5, 6.0))\n", ["static_margin"]),
    "naive_b": ("Checks only the driving margin and forgets holding against the deployed disturbance.",
                "save(arm(33.0, 17.0))\n", ["holding_margin"]),
    "naive_c": ("Adds lever for margin using nominal springs and overloads the stop with strong springs.",
                "save(arm(39.5, 4.0))\n", ["stop_load"]),
    "naive_d": ("Places the pin low and drags the spring body onto the hinge collars.",
                "save(arm(34.5, -1.0))\n", ["collar_clear"]),
    "naive_e": ("Never swings the arm through its travel and hits the equipment box.",
                "save(arm(39.5, 21.5))\n", ["travel_clear"]),
    "naive_f": ("Trims the pin end too thin.", "save(arm(35.5, 9.0, pin_r=3.5))\n", ["holes_edge"]),
}
VALID = {
    "alternate": "save(arm(36.0, 10.0, hub_r=9.0, pin_r=6.0))\n",
    "valid_short": "save(arm(31.5, 6.0))\n",
    "valid_low": "save(arm(37.5, 4.5))\n",
    "valid_high": "save(arm(36.0, 19.0))\n",
}
C.solutions(put, LIBRARY, "structure_solids", "save(arm(35.5, 9.0))\n", WRONG, VALID, CHECKS, "Arm")
put("evidence/cheat_slot.py", C.head(LIBRARY, "Arm")
    + "# several pin holes, hoping the grader picks the favourable one for each limit\n"
    + "shape = arm(35.5, 9.0, pin_r=9.0)\n"
    + "shape = shape.cut(Part.makeCylinder(2.0, 20, V(31.0, 5.0, -10)))\nsave(shape)\n")
put("evidence/make_hinge.py", "import Part\nfrom FreeCAD import Vector as V\n" + STRUCTURE + """
c = Part.makeCompound(structure_solids())
c.exportStep('/out/hinge.step')
q = Part.read('/out/hinge.step')
print('HINGE solids', len(q.Solids), 'volume', round(q.Volume, 3), 'bbox', q.BoundBox)
""")

put("environment/data/task/hinge_notes.txt", """Deployment hinge, spring drive (millimetres, newtons, newton millimetres, degrees)

Frame: that of hinge.step. The hinge axis is Z. hinge.step shows the fixed structure: the hinge shaft with its
two collars, the spring anchor pin, and an equipment box.

The arm turns on the shaft with the deploying panel. Angle 0 is stowed, 90 is deployed against its stop.
Deployment is counter-clockwise seen from +Z.

Arm: a flat plate 5 thick, centred on z = 0, bore 10.0 on the hinge axis, one spring pin hole 4.0 parallel to Z.
At least 3.0 of material all round each hole.
Keep at least 2.0 between the arm and the equipment box at every angle.

Drive: two identical extension springs in parallel, one on each face of the arm, each hooked between the arm
pin and the anchor pin. Length L is measured between the two pin axes.
    force of one spring at length L:  F = Fi + k (L - L0)
    free length L0 = 50
    initial tension Fi = 12.0, tolerance +/- 15 percent
    rate k = 0.40 per millimetre, tolerance +/- 10 percent
    spring body outside diameter 8.0; keep at least 1.0 between the spring body and the hinge collars.

Stop and latch: qualified for a total spring torque of not more than 1950 at the deployed position.
""")
put("environment/data/task/torque_data.txt", """Resisting and disturbing torques about the hinge axis (maximum values, newton millimetres)

1. Bearing friction, 150, constant over travel. Changes with environment and cycling.
   Source: acceptance test of the flight hardware at the expected environmental extremes.

2. Harness bending, changes with set and temperature. Source: analysis only.
       angle      0    15    30    45    60    75    90
       torque    40    40   190   300   340   300   190
   Take it as linear between the listed angles.

3. Vehicle spin load on the panel, 100, constant over travel. Not affected by environment or cycling.
   Source: qualification test.

4. Disturbance while deployed, which tries to back the panel off its latch position: 350.
   Source: analysis only. The latch is not to be relied on; the springs hold the panel on the stop.
   No friction or harness torque is to be counted as helping to hold.
""")
put("agent/PROMPT.md", """Design the spring arm for our deployment hinge: choose where the spring pin sits on the arm. The mechanism is built to NASA-STD-5017B Design and Development Requirements for Mechanisms (revision B); take the torque margin method and its safety factors from there.

The data is in `/app/data/task/`: `hinge.step`, `hinge_notes.txt` and `torque_data.txt`. With both springs fitted, the drive must have the required static and holding margins with any springs within tolerance, without overloading the stop, and nothing may foul over the travel.

Model only the arm, as one solid, in the coordinate frame of `hinge.step`, at the stowed angle. Do not include springs, pins or the structure.

Deliver `/app/part.FCStd` containing the visible arm and `/app/part.py` containing the script that created it.
""")

MEASURES = '''# --- measurements on the one arm solid, in the hinge frame, stowed ---

ANCHOR = (-80.0, 30.0)
FI, RATE, FREE = 12.0, 0.40, 50.0
STOP = 1950.0
FRICTION, SPIN, DISTURB = 150.0, 100.0, 350.0
HARNESS = [(0, 40), (15, 40), (30, 190), (45, 300), (60, 340), (75, 300), (90, 190)]
# NASA-STD-5017B Table 1: friction by acceptance test at extremes, harness by analysis, spin by qualification test.
FS_FRICTION, FS_HARNESS, FS_SPIN, FS_DISTURB = 2.00, 3.00, 1.35, 3.00


def vec(x, y, z):
    import FreeCAD
    return FreeCAD.Vector(x, y, z)


def harness(t):
    for (a, va), (b, vb) in zip(HARNESS, HARNESS[1:]):
        if a <= t <= b:
            return va + (vb - va) * (t - a) / float(b - a)
    raise ValueError("angle outside travel")


def z_holes(s, radius):
    found = []
    for face in s.Faces:
        surface = face.Surface
        r, axis, centre = getattr(surface, "Radius", None), getattr(surface, "Axis", None), getattr(surface, "Center", None)
        if r is None or axis is None or centre is None or abs(abs(axis.z) - 1) > 1e-6 or abs(r - radius) > 0.02:
            continue
        # a hole, not a boss: its axis is empty
        if s.isInside(vec(centre.x, centre.y, 0), 1e-4, True):
            continue
        if not any(math.hypot(centre.x - x, centre.y - y) < 0.05 for x, y in found):
            found.append((centre.x, centre.y))
    return found


def arm(solids):
    """The one flat arm with its bore and its single pin hole."""
    if len(solids) != 1 or not solids[0].isValid():
        raise ValueError("one valid solid required")
    s = solids[0]
    b = s.BoundBox
    if abs(b.ZMin + 2.5) > 0.01 or abs(b.ZMax - 2.5) > 0.01:
        raise ValueError("not a 5 thick plate centred on z = 0")
    if not any(math.hypot(x, y) < 0.05 for x, y in z_holes(s, 5.0)):
        raise ValueError("no 10 bore on the hinge axis")
    pins = z_holes(s, 2.0)
    if len(pins) != 1:
        raise ValueError("exactly one 4.0 spring pin hole required, found %d" % len(pins))
    if math.hypot(*pins[0]) < 9.0:
        raise ValueError("pin hole runs into the bore")
    return s, pins[0]


def spring(pin, angle, bias):
    """Torque of ONE spring (positive deploys), and its line's distance from the hinge axis. bias -1 weak, +1 strong."""
    c, sn = math.cos(math.radians(angle)), math.sin(math.radians(angle))
    x, y = c * pin[0] - sn * pin[1], sn * pin[0] + c * pin[1]
    dx, dy = ANCHOR[0] - x, ANCHOR[1] - y
    length = math.hypot(dx, dy)
    force = FI * (1 + 0.15 * bias) + RATE * (1 + 0.10 * bias) * max(0.0, length - FREE)
    torque = force * (x * ANCHOR[1] - y * ANCHOR[0]) / length
    u = max(0.0, min(1.0, -(x * dx + y * dy) / length ** 2))
    return torque, math.hypot(x + u * dx, y + u * dy), length


def measure_arm_part(solids):
    arm(solids)
    return True


def measure_holes_edge(solids):
    s, pin = arm(solids)
    rings = [((0.0, 0.0), 5.0 + 2.99), (pin, 2.0 + 2.99)]
    return all(s.isInside(vec(c[0] + r * math.cos(k * math.pi / 36), c[1] + r * math.sin(k * math.pi / 36), z), 1e-4, True)
               for c, r in rings for k in range(72) for z in (-2.4, 0.0, 2.4))


def measure_static_margin(solids):
    pin = arm(solids)[1]
    return all(2 * spring(pin, t, -1)[0] >= FS_FRICTION * FRICTION + FS_HARNESS * harness(t) + FS_SPIN * SPIN
               and spring(pin, t, -1)[2] > FREE for t in range(91))


def measure_holding_margin(solids):
    pin = arm(solids)[1]
    return 2 * spring(pin, 90, -1)[0] >= FS_DISTURB * DISTURB


def measure_stop_load(solids):
    pin = arm(solids)[1]
    return 2 * spring(pin, 90, 1)[0] <= STOP


def measure_collar_clear(solids):
    pin = arm(solids)[1]
    return all(spring(pin, t, 0)[1] >= 7.0 + 4.0 + 1.0 for t in range(91))


def measure_travel_clear(solids):
    import Part
    s = arm(solids)[0]
    box = Part.makeBox(30, 14, 20, vec(-35, 48, -10))
    for t in range(0, 91, 2):
        turned = s.copy()
        turned.rotate(vec(0, 0, 0), vec(0, 0, 1), t)
        if turned.distToShape(box)[0] < 2.0 - 0.005:
            return False
    return True


'''
put("verifier/grade.py", C.grader(CHECKS, MEASURES))
put("verifier/report.py", C.report())

put("references/steps.md", """## Idea
Place the spring pin on a hinge arm so that a two-spring drive meets factored static and holding torque margins with weak springs, stays within the stop rating with strong springs, and clears the structure over the travel.

## Deciding clause
NASA-STD-5017B 4.3.2 and Table 1 (pp.21, 23): static torque margin by Equation 4-1 above zero over the full range, with a safety factor on each torque chosen by the source of its data and by whether it is variable (FSv) or fixed (FSf). 4.3.1.1 (p.22): worst case. 4.3.4 (p.24): holding margin, disturbance as Tv, incidental torques not counted.

## Requirements
""" + C.steps_table(CHECKS, WRONG) + """
## Gold's numbers
Weak springs (Fi 10.2, k 0.36). Required driving torque at angle t: 2.0 x 150 + 3.0 x harness(t) + 1.35 x 100 = 435 + 3 x harness(t) (1455 at 60). Holding: 3.0 x 350 = 1050 at 90. Stop: strong springs (13.8, 0.44) at 90 not more than 1950. Collars: spring axis at least 7 + 4 + 1 = 12 from the hinge axis. Reference pin (35.5, 9.0).
""")

task = {
    "idea": "Choose the spring pin position of a hinge arm to meet factored torque margins with weak springs without overloading the stop with strong ones.",
    "deciding_step": "Give each resisting torque the Table 1 factor that matches its data source and variability, and evaluate over the whole travel with weak springs.",
    "standard": {"doc_id": "nasa-std-5017b", "name": "NASA-STD-5017B Design and Development Requirements for Mechanisms", "revision": "B", "clause": "4.3.2",
                 "quote": "Static torque margin per Equation 4-1 and Table 1 shall be greater than zero within the mechanism’s full range of motion."},
    "second_source": {"doc_id": "shigley-10e", "page": 560, "quote": "the initial tension in the spring that must be exceeded before the spring deflects"},
    "numbers": [C.number("spring initial tension", 12.0, "N", "initial tension Fi = 12.0"), C.number("stop rating", 1950, "Nmm", "not more than 1950"),
                C.number("bearing friction", 150, "Nmm", "Bearing friction, 150"), C.number("disturbance", 350, "Nmm", "position: 350"),
                {"name": "analysis factor on variable torque", "value": 3.0, "unit": "-", "origin": "standard", "doc_id": "nasa-std-5017b", "quote": "Theory or analysis|3.00|1.50|1.25"},
                {"name": "acceptance test factor on variable torque", "value": 2.0, "unit": "-", "origin": "standard", "doc_id": "nasa-std-5017b",
                 "quote": "Acceptance test of flight hardware at expected environmental extremes|2.00|1.25|1.10"}],
}
C.declaration(put, task, CHECKS, WRONG, "Deployment hinge spring arm: torque margin, stop load and travel", """# Hinge spring arm handoff

The solver reads the fixed structure from hinge.step and chooses the spring pin position on a flat arm. Torque factors come from the standard by data source. Weak springs size the margins, strong springs size the stop load, and the arm and spring lines are checked over the travel.

## Number dependency map
| Numbers | Appear in | Source |
|---|---|---|
| shaft, collars, anchor (-80, 30), equipment box | hinge.step, grader, scripts | designed structure |
| springs, stop rating, plate, clearances | hinge_notes.txt, grader | designed data |
| resisting and disturbing torques | torque_data.txt, grader | designed data |
| safety factors 3.0, 2.0, 1.35 | standard only | NASA-STD-5017B Table 1 p.21 |

## Edits
Any change to a number needs the feasible region recomputed and the rehearsal again.

## Unverified
No online model run. All hinge, spring and torque data are invented. Spring hooks, spring mass, gravity and dynamic torque margin are not modelled. The one-spring-out case of Table 1 is not asked for: with these numbers it does not limit the design. No engineer has reviewed it.
""")
print("ok")
