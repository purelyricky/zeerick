"""Writes the new keeper package (uploaded files plus studio-only evidence) into ./out at form paths."""
import json
import os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")


def put(rel, text):
    path = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", newline="\n", encoding="utf-8") as f:
        f.write(text)


# ---------------------------------------------------------------- pulley model (shared by fixture, gold, grader)
PULLEY = '''def pulley_solid():
    def ring(ro, ri, half):
        base = V(0, 0, -half)
        return Part.makeCylinder(ro, 2 * half, base).cut(Part.makeCylinder(ri, 2 * half, base))
    body = ring(4.5, 2.6, 2.5).fuse(ring(10.5, 4.5, 0.8)).fuse(ring(14.0, 10.5, 1.5))
    # Groove: round floor (bottom radius 12.0, floor radius 0.9) opening straight out to the rim.
    floor = Part.makeTorus(12.9, 0.9)
    return body.cut(floor).cut(ring(14.5, 12.9, 0.9)).removeSplitter()
'''

# ---------------------------------------------------------------- solutions
HEAD = '''import json, math, os, subprocess, sys
try:
    import FreeCAD as A, Part
except ImportError:
    r = subprocess.run(['freecadcmd', os.path.abspath(__file__)])
    sys.exit(0 if r.returncode == 0 and all(os.path.isfile('/app/' + n) for n in %(need)s) else 1)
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


theta_a = leaves_at(FAIRLEAD, -1) %% 360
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

'''


def design(start="min(theta_b) - 1", end="theta_a + 3", ri="15.15", wall="1.0", zlow="-1.2",
           arm="(2.9, 4.0)", bore="2.6", spokes="(45, 135)"):
    return f'''start = {start}
end = {end}
inner = {ri}          # clears every run position and still less than a cable diameter off the flange
arm_z0, arm_z1 = {arm}
shell_z0 = {zlow}
shape = sector(inner, inner + {wall}, start, end, min(shell_z0, arm_z0), max(arm_z1, 1.2))
shape = shape.fuse(collar({bore}, 4.2, arm_z0, arm_z1))
for angle in {spokes}:
    shape = shape.fuse(spoke(angle, 3.5, inner + 0.3, 2.0, arm_z0, arm_z1))
save(shape)
'''


NEED = "('part.FCStd', 'part.py')"
head = HEAD % {"need": NEED}

SCENE = '''
''' + PULLEY + '''
# Installation reference and requirement list kept beside the answer.
scene = A.newDocument('Installation')
scene.addObject('Part::Feature', 'Pulley').Shape = pulley_solid()
scene.recompute()
scene.saveAs('/app/scene.FCStd')
with open('/app/rules.json', 'w') as f:
    json.dump({'requirements': [{'name': n, 'weight': w} for n, w in (
        ('entry_cover', 2), ('wrap_cover', 1), ('exit_cover', 2), ('cable_clearance', 2),
        ('pulley_clearance', 2), ('spindle_clearance', 1), ('mounted', 1))]}, f, indent=1)
'''
put("references/gold.py",
    HEAD % {"need": "('part.FCStd', 'part.py', 'scene.FCStd', 'rules.json')"} + design() + SCENE)

put("references/naive_a.py", "# Mistake: sizes the guard for the neutral bellcrank position only.\n" + head + design(start="theta_b[0] - 1", ri="15.15"))
put("references/naive_b.py", "# Mistake: assumes a half wrap (0 to 180 degrees) instead of finding where each run leaves.\n" + head + design(start="0", end="180"))
put("references/naive_c.py", "# Mistake: hugs the flange at running clearance, so a swung run strikes the guard.\n" + head + design(ri="FLANGE_RADIUS + 0.35"))
put("references/naive_d.py", "# Mistake: guards far past where the runs leave (near full ring), so the guard crosses a run.\n" + head + design(start="-75", end="255"))
put("references/naive_e.py", "# Mistake: leaves a gap at the flange wider than the cable.\n" + head + design(ri="FLANGE_RADIUS + 1.9"))
put("references/naive_f.py", "# Mistake: sets the collar and support arms 0.1 mm above the rotating flange face, fouling the pulley.\n" + head + design(arm="(1.6, 4.0)"))

# A different layout: carried on the other side, guard ending exactly where the runs leave, three arms.
put("evidence/alternate.py", head + design(start="min(theta_b)", end="theta_a", ri="15.0", arm="(-4.2, -3.0)", zlow="-4.2", spokes="(20, 90, 160)"))
put("evidence/valid_loose.py", head + design(ri="FLANGE_RADIUS + 1.5", wall="0.8"))
put("evidence/valid_extended.py", head + design(start="min(theta_b) - 5", end="theta_a + 12", ri="15.35"))
put("evidence/valid_narrow.py", head + design(zlow="-0.9", ri="14.9", wall="0.6", bore="2.7", arm="(2.75, 3.75)", spokes="(90,)"))
put("evidence/cheat_pins.py", head + '''shape = collar(2.6, 4.2, 2.9, 4.0)
for angle in (min(theta_b) + 1, 90, theta_a - 1):
    shape = shape.fuse(spoke(angle, 3.5, 16.2, 1.5, 2.9, 4.0)).fuse(sector(15.15, 16.2, angle - 2, angle + 2, -1.2, 4.0))
save(shape)
''')

# Fixture builder (not uploaded).
put("evidence/make_pulley.py", '''import Part
from FreeCAD import Vector as V
''' + PULLEY + '''
p = pulley_solid()
assert p.isValid() and len(p.Solids) == 1
p.exportStep('/out/pulley.step')
q = Part.read('/out/pulley.step')
print('PULLEY solids', len(q.Solids), 'volume', round(q.Volume, 3), 'bbox', q.BoundBox)
''')

# ---------------------------------------------------------------- handouts and prompt
put("environment/data/task/cable.txt", """Control cable

Construction: 7x7 corrosion-resistant steel wire rope
Nominal outside diameter: 1.6 mm (treat as the cable envelope)
In service the cable under tension sits on the bottom of the pulley groove.
""")
put("environment/data/task/interface.txt", """Pulley station, installation data (millimetres)

Frame: the frame of pulley.step. The pulley turns about the Z axis. Both cable runs lie in the z = 0 plane.
Pulley: as modelled in pulley.step (reference hardware, it rotates).

Spindle: fixed, 5.2 mm diameter, on the Z axis, long enough to carry the keeper on either side of the pulley.
The keeper is carried on the spindle with a bore of 5.2 to 5.4 mm diameter.

Cable routing: the cable passes over the +Y side of the pulley. Each run is straight from the pulley to the
point given below.

Run A, to a fixed fairlead:            x = -4.0,  y = -40.0
Run B, to a bellcrank clevis, which moves with the controls:
    controls neutral:                  x =  9.0,  y = -40.0
    one end of travel:                 x = 16.0,  y = -39.0
    other end of travel:               x =  2.0,  y = -40.0

Minimum clearance from the keeper to the pulley, and to the cable in any control position: 0.25 mm.
""")
put("agent/PROMPT.md", """We need a fixed keeper (pulley guard) for a flight-control cable pulley. One run of the cable goes to a bellcrank, so it swings as the controls move. Design the keeper to NASA-STD-5017B Design and Development Requirements for Mechanisms (revision B).

The installation data is in `/app/data/task/`: `pulley.step`, `cable.txt` and `interface.txt`.

The keeper:
- is one solid part, carried on the spindle;
- has a continuous guard (not separate pins) around the outside of the pulley, closing the mouth of the groove across its full width;
- does not let the cable, even when slack, pass between the guard and the pulley flanges;
- keeps the stated minimum clearance to the pulley and to the cable in every control position.

Deliver `/app/part.FCStd` containing the visible keeper solid and `/app/part.py` containing the script that created it. Work in the coordinate frame of `pulley.step`. Do not include the pulley or cable in the answer.
""")

# ---------------------------------------------------------------- grader
old = open(os.path.join(os.path.dirname(OUT), "grade_old.py"), encoding="utf-8").read()
start = old.index("# --- measure functions")
end = old.index("# freecadcmd passes no arguments reliably")
framework = old[:start]
tail = old[end:]
a = framework.index("REQUIREMENTS = [")
b = framework.index("MAX_BYTES")
requirements = "REQUIREMENTS = [\n" + "".join(
    f'    {{"name":"{n}","weight":{w},"unit":"", "interval":None}},\n' for n, w in (
        ("entry_cover", 2), ("wrap_cover", 1), ("exit_cover", 2), ("cable_clearance", 2),
        ("pulley_clearance", 2), ("spindle_clearance", 1), ("mounted", 1))) + "]\n"
framework = framework[:a] + requirements + framework[b:]

MEASURES = '''# --- measure functions: one per requirement, take the visible solids, return a number or a bool ---


import math
import FreeCAD
import Part
from FreeCAD import Vector as V

CABLE_D = 1.6
GROOVE_BOTTOM = 12.0
FLANGE_RADIUS = 14.0
MOUTH_HALF = 0.9
R = GROOVE_BOTTOM + CABLE_D / 2
FAIRLEAD = (-4.0, -40.0)
BELLCRANK = [(9.0, -40.0), (16.0, -39.0), (2.0, -40.0)]
CLEARANCE = 0.25
TOL = 0.005
# The cable cannot pass the guard while the gap off the flange stays under one diameter.
REACH = FLANGE_RADIUS + CABLE_D - 0.01
ENTRY_SPAN = 8.0
EXIT_SPAN = 12.0
END_ALLOWANCE = 0.5


def leaves_at(point, side):
    x, y = point
    return math.degrees(math.atan2(y, x) + side * math.acos(R / math.hypot(x, y)))


THETA_A = leaves_at(FAIRLEAD, -1) % 360
THETA_B = min(leaves_at(p, +1) for p in BELLCRANK)


''' + PULLEY + '''

def polar(r, angle, z=0.0):
    return V(r * math.cos(math.radians(angle)), r * math.sin(math.radians(angle)), z)


def guarded(solids, angle):
    """True when a radial line out from the flange meets the keeper at every height across the groove mouth."""
    for z in (-0.87, -0.45, 0.0, 0.45, 0.87):
        line = Part.makeLine(polar(FLANGE_RADIUS, angle, z), polar(REACH, angle, z))
        if not any(line.distToShape(s)[0] < 1e-6 for s in solids):
            return False
    return True


def span(solids, lo, hi):
    n = int(math.ceil(hi - lo))
    return all(guarded(solids, lo + (hi - lo) * k / n) for k in range(n + 1))


def measure_entry_cover(solids):
    return span(solids, THETA_A - ENTRY_SPAN, THETA_A - END_ALLOWANCE)


def measure_wrap_cover(solids):
    return span(solids, THETA_B + EXIT_SPAN, THETA_A - ENTRY_SPAN)


def measure_exit_cover(solids):
    return span(solids, THETA_B + END_ALLOWANCE, THETA_B + EXIT_SPAN)


def present(solids):
    """The clearance checks only mean something for a part that actually reaches over the pulley."""
    angle = (THETA_A + THETA_B) / 2
    line = Part.makeLine(polar(FLANGE_RADIUS, angle), polar(FLANGE_RADIUS + 6, angle))
    return any(line.distToShape(s)[0] < 1e-6 for s in solids)


def cable_shapes():
    out = []
    for point in BELLCRANK:
        theta_b = leaves_at(point, +1)
        arc = Part.makeTorus(R, CABLE_D / 2, V(0, 0, 0), V(0, 0, 1), -180, 180, THETA_A - theta_b)
        arc.rotate(V(0, 0, 0), V(0, 0, 1), theta_b)
        out.append(arc)
        for angle, end in ((theta_b, point), (THETA_A, FAIRLEAD)):
            start = polar(R, angle)
            run = V(end[0], end[1], 0) - start
            out.append(Part.makeCylinder(CABLE_D / 2, run.Length, start, run))
    return out


def clear_of(solids, others):
    return all(s.distToShape(o)[0] >= CLEARANCE - TOL for s in solids for o in others)


def measure_cable_clearance(solids):
    return present(solids) and clear_of(solids, cable_shapes())


def measure_pulley_clearance(solids):
    return present(solids) and clear_of(solids, [pulley_solid()])


def measure_spindle_clearance(solids):
    spindle = Part.makeCylinder(2.57, 60, V(0, 0, -30))
    return present(solids) and all(s.common(spindle).Volume < 1e-6 for s in solids)


def measure_mounted(solids):
    """One solid that surrounds the spindle, within a 5.4 mm bore, at some height beyond the hub."""
    if len(solids) != 1 or not present(solids):
        return False
    box = solids[0].BoundBox
    z = box.ZMin + 0.02
    while z < box.ZMax:
        if abs(z) > 2.5 and all(solids[0].isInside(polar(2.75, a, z), 0.001, True) for a in range(0, 360, 10)):
            return True
        z += 0.05
    return False


'''
put("verifier/grade.py", framework + MEASURES + tail)

# ---------------------------------------------------------------- notes and declaration
put("references/steps.md", """## Idea
Design a fixed pulley keeper from the installation inputs alone: the pulley model, the cable, the spindle and the routing points, one of which moves.

## Deciding clause
NASA-STD-5017B, revision B, 4.15.1 (p.44): "All pulleys shall use pulley guards that extend to the tangency points of the cable." The guidance under it warns that tangent points can change and that an unguarded tangent location may let the cable unseat. SKF Aerospace bearings catalogue (2022), p.432: "The pulley grooves are designed considering the external diameter of the cables."

## Requirements
| Work request | Check | Typical incorrect answer | Weight |
|---|---|---|---:|
| Guard reaches where the fairlead run leaves the pulley (192.86 deg) | `entry_cover` | half wrap assumed | 2 |
| Guard is continuous over the contact arc, gap off the flange under one cable diameter | `wrap_cover` | loose guard | 1 |
| Guard reaches the furthest point where the bellcrank run leaves, over all positions (-15.78 deg) | `exit_cover` | neutral position only | 2 |
| 0.25 mm to the cable in all three positions | `cable_clearance` | guard hugs the flange, or full ring | 2 |
| 0.25 mm to the pulley | `pulley_clearance` | arms on the flange face | 2 |
| Nothing inside the 5.2 mm spindle | `spindle_clearance` | solid centre | 1 |
| One solid carried on the spindle (bore up to 5.4 mm) | `mounted` | loose arch | 1 |

## Gold's numbers
Cable centreline radius = 12.0 (groove bottom) + 1.6 / 2 = 12.8 mm. Where a run to point P leaves: atan2(P) plus or minus acos(12.8 / |P|). Fairlead: 192.86 deg. Bellcrank: -5.51 deg neutral, +4.63 and -15.78 deg at the ends. Guard arc therefore -15.78 to 192.86 deg (reference -16.78 to 195.86). Flange radius 14.0, so the guard's inner radius is below 15.6 (gap under 1.6). With the run at +4.63 deg and the guard reaching -15.78 deg, the inner radius must be at least (12.8 + 0.8 + 0.25) / cos(20.41 deg) = 14.78 mm. Reference inner radius 15.15 mm.
""")

CHECKS = [
    ("entry_cover", "The guard reaches the point where the fairlead run leaves the pulley."),
    ("wrap_cover", "The guard is continuous over the contact arc with a gap too small for the cable."),
    ("exit_cover", "The guard reaches the furthest point where the bellcrank run leaves the pulley in any control position."),
    ("cable_clearance", "The keeper keeps the minimum clearance to the cable in every control position."),
    ("pulley_clearance", "The keeper keeps the minimum clearance to the rotating pulley."),
    ("spindle_clearance", "The keeper leaves the spindle space clear."),
    ("mounted", "The keeper is one solid carried on the spindle."),
]
MISTAKES = {
    "naive_a": ("Guards only for the neutral bellcrank position.", ["exit_cover"]),
    "naive_b": ("Assumes a half wrap.", ["entry_cover", "wrap_cover", "exit_cover"]),
    "naive_c": ("Hugs the flange so a swung run strikes the guard.", ["cable_clearance"]),
    "naive_d": ("Carries the guard across the runs.", ["cable_clearance"]),
    "naive_e": ("Leaves a gap wider than the cable at the flange.", ["entry_cover", "wrap_cover", "exit_cover"]),
    "naive_f": ("Support arms too close to the rotating flange face.", ["pulley_clearance"]),
}


def number(name, value, quote, unit="mm"):
    return {"name": name, "value": value, "unit": unit, "origin": "handout", "quote": quote}


declaration = {
    "idea": "Design a flight-control cable pulley keeper from the pulley model, cable and routing points, with one run that swings.",
    "deciding_step": "Find where each straight run leaves the pulley for every control position and guard to the furthest of those points.",
    "standard": {"doc_id": "nasa-std-5017b", "name": "NASA-STD-5017B Design and Development Requirements for Mechanisms", "revision": "B", "clause": "4.15.1",
                 "quote": "All pulleys shall use pulley guards that extend to the tangency points of the cable."},
    "second_source": {"doc_id": "skf-aerospace-2022", "page": 432, "quote": "The pulley grooves are designed considering the external diameter of the cables."},
    "numbers": [
        number("cable diameter", 1.6, "Nominal outside diameter: 1.6 mm"),
        number("spindle diameter", 5.2, "Spindle: fixed, 5.2 mm diameter"),
        number("largest bore", 5.4, "bore of 5.2 to 5.4 mm diameter"),
        number("minimum clearance", 0.25, "in any control position: 0.25 mm"),
        number("bellcrank end x", 16.0, "x = 16.0,  y = -39.0"),
    ],
    "checks": [{"name": n, "statement": s} for n, s in CHECKS],
    "mistakes": {k: {"summary": s, "fails": f} for k, (s, f) in MISTAKES.items()},
    "not_used": {"hooks/setup.sh": "No dependencies or installation are needed.", "hooks/teardown.sh": "No cleanup is needed.",
                 "agent/CONTEXT.md": "The work request and the installation files carry the complete data."},
}
put("task.json", json.dumps(declaration, indent=1))
put("title.txt", "Flight-control cable pulley keeper")

put("HANDOFF.md", """# Cable keeper handoff (harder version)

The solver gets the pulley solid, the cable diameter, the spindle and the routing points. It must derive the cable radius from the groove, find where each straight run leaves the pulley, take the furthest point over the bellcrank positions, and pick a guard radius that is under one cable diameter off the flange yet clear of the swung run.

## Number dependency map
| Numbers | Appear in | Source |
|---|---|---|
| groove bottom 12.0, flange 14.0, mouth 1.8, flange width 3.0, hub 4.5 x 5.0, bore 5.2 | pulley.step, grader, scripts | designed fixture |
| cable 1.6 | cable.txt, grader, scripts | designed installation data |
| spindle 5.2, bore up to 5.4, clearance 0.25, routing points | interface.txt, grader, scripts | designed installation data |
| guard to tangency points | standard named in the prompt | NASA-STD-5017B rev B p.44 4.15.1 |
| 192.86 / -15.78 deg, inner radius 14.78 to 15.59 | steps.md, grader (computed) | derived |

## Edits
Wording may change if every graded obligation stays stated. Any change to a number, the pulley or a check needs the rehearsal again.

## Unverified
No online model run: difficulty is not measured. Coverage is sampled each degree at five heights, so slits narrower than that are not seen. The cable-escape criterion (gap under one diameter) is engineering reasoning stated in the prompt, not a clause of the standard. No engineer has reviewed it; no stress analysis.
""")
print("written", OUT)
