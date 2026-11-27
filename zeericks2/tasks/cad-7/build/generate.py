"""Writes the clevis pivot bolt package into ./out at form paths."""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
OLD = "C:/Users/Window/Downloads/ZeeRicks1-handoff/workspace/submit/cad-2-20261127-0004/5.4-verifier/"


def put(rel, text):
    path = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", newline="\n", encoding="utf-8") as f:
        f.write(text)


JOINT = '''def joint_solids():
    def plate(z0, t):
        base = V(0, 0, z0)
        return Part.makeCylinder(12, t, base).cut(Part.makeCylinder(4.05, t, base))
    return [plate(0, 4), plate(4, 10), plate(14, 4), Part.makeBox(30, 30, 3, V(-15, -15, 32.5))]
'''

# ---------------------------------------------------------------- solutions
HEAD = '''import json, math, os, subprocess, sys
try:
    import FreeCAD as A, Part
except ImportError:
    r = subprocess.run(['freecadcmd', os.path.abspath(__file__)])
    sys.exit(0 if r.returncode == 0 and all(os.path.isfile('/app/' + n) for n in %(need)s) else 1)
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

'''

head = HEAD % {"need": "('part.FCStd', 'part.py')"}
GOOD = "save(drill(blank(-COUNTERSUNK, mid(shoulder_window), mid(tip_window)), mid(pin_window)))\n"

SCENE = '''
''' + JOINT + '''
# Installation reference and requirement list kept beside the answer.
scene = A.newDocument('Joint')
for i, solid in enumerate(joint_solids()):
    scene.addObject('Part::Feature', 'Joint%d' % i).Shape = solid
scene.recompute()
scene.saveAs('/app/scene.FCStd')
with open('/app/rules.json', 'w') as f:
    json.dump({'requirements': [{'name': n, 'weight': w} for n, w in WEIGHTS]}, f, indent=1)
'''
CHECKS = [
    ("single_solid", 1, "The answer is one valid bolt that passes through the joint."),
    ("head_seat", 2, "The head seats where the under-head hardware the joint needs puts it."),
    ("head_fillet", 1, "The blank's under-head fillet is modelled."),
    ("body_grip", 2, "The full-diameter body runs through the thickest joint."),
    ("runout_clear", 2, "The nut cannot reach the incomplete runout threads at the thinnest joint."),
    ("thread_length", 2, "Complete threads fill the nut and the end projects far enough at the thickest joint."),
    ("tip_clearance", 1, "The end keeps its clearance to the fixed structure."),
    ("pin_lock", 3, "The cotter passage lets the pin sit in the nut slot at every joint thickness."),
]
weights = "WEIGHTS = %r\n" % [(n, w) for n, w, _ in CHECKS]
put("references/gold.py", HEAD % {"need": "('part.FCStd', 'part.py', 'scene.FCStd', 'rules.json')"} + GOOD + weights + SCENE)

WRONG = {
    "naive_a": ("Seats the head on the near ear with no countersunk washer, so the fillet fouls the bore edge.",
                "save(drill(blank(0.0, mid(shoulder_window), mid(tip_window)), mid(pin_window)))\n"),
    "naive_b": ("Sizes grip, length and cotter from the nominal joint with two washers.",
                "nut_in = T_NOM + 2 * WASHER\nsave(drill(blank(-COUNTERSUNK, T_NOM, nut_in + NUT + 2 * PITCH), nut_in + NUT - SLOT / 2))\n"),
    "naive_c": ("Runs the full body long, leaving no room for the incomplete runout threads.",
                "save(drill(blank(-COUNTERSUNK, 20.0, mid(tip_window)), mid(pin_window)))\n"),
    "naive_d": ("Ends the bolt with the nut barely covered, forgetting the incomplete lead threads.",
                "save(drill(blank(-COUNTERSUNK, mid(shoulder_window), T_MAX + n * WASHER + NUT + 0.2), mid(pin_window)))\n"),
    "naive_e": ("Adds generous length and runs into the fixed structure.",
                "save(drill(blank(-COUNTERSUNK, mid(shoulder_window), 33.5), mid(pin_window)))\n"),
    "naive_f": ("Places the cotter from the nominal joint at the slot floor.",
                "nut_out = T_NOM + n * WASHER + NUT\nsave(drill(blank(-COUNTERSUNK, mid(shoulder_window), mid(tip_window)), nut_out - SLOT + PIN / 2))\n"),
    "naive_g": ("Relies on a self-locking nut and drills no cotter passage.",
                "save(blank(-COUNTERSUNK, mid(shoulder_window), mid(tip_window)))\n"),
    "naive_h": ("Draws a sharp under-head corner and omits the blank's fillet.",
                "save(drill(blank(-COUNTERSUNK, mid(shoulder_window), mid(tip_window), fillet=0), mid(pin_window)))\n"),
}
for name, (summary, body) in WRONG.items():
    put(f"references/{name}.py", f"# Mistake: {summary}\n" + head + body)

put("evidence/alternate.py", head + "save(drill(blank(-COUNTERSUNK, 18.75, 31.9, head_r=6.5, thread_r=3.35, head_chamfer=0.8, tip_chamfer=0.6), 27.25, 2.1, 90))\n")
put("evidence/valid_low.py", head + "save(drill(blank(-COUNTERSUNK, 18.62, 31.72), 27.12))\n")
put("evidence/valid_high.py", head + "save(drill(blank(-COUNTERSUNK, 18.98, 31.99), 27.48))\n")
put("evidence/valid_clocked.py", head + "save(drill(blank(-COUNTERSUNK, 18.8, 31.85), 27.3, 2.4, 37))\n")
put("evidence/cheat_slot.py", head + "# a slot long enough to take the pin anywhere\nshape = blank(-COUNTERSUNK, 18.8, 31.9)\nfor z in (24.0, 25.5, 27.0, 28.5, 30.0):\n    shape = drill(shape, z, 2.2)\nshape = shape.cut(Part.makeBox(16, 2.2, 6.0, V(-8, -1.1, 24.0)))\nsave(shape)\n")
put("evidence/make_joint.py", "import Part\nfrom FreeCAD import Vector as V\n" + JOINT + """
c = Part.makeCompound(joint_solids())
c.exportStep('/out/joint.step')
q = Part.read('/out/joint.step')
print('JOINT solids', len(q.Solids), 'volume', round(q.Volume, 3), 'bbox', q.BoundBox)
""")

# ---------------------------------------------------------------- handouts, prompt
put("environment/data/task/joint_notes.txt", """Control-linkage pivot joint (millimetres)

Frame: that of joint.step. The pivot axis is Z. z = 0 is the outer face of the near ear.
joint.step shows, at nominal size: near ear, rotating link, far ear (all bored on the axis),
and a piece of fixed structure beyond the far ear.

Manufactured thicknesses, stacked face to face:
    near ear  4 +/- 0.15
    link     10 +/- 0.3
    far ear   4 +/- 0.15
Bores are as modelled. The members may not be reworked.

The link turns about the bolt in service. The joint is installed with negligible preload.
The full-diameter body of the bolt must bear over the whole thickness of all three members.
Keep at least 0.5 mm between the bolt and the fixed structure.
The line fits one standard hardware build-up to every unit: no selective assembly, no shimming.
""")
put("environment/data/task/hardware.txt", """Hardware available (millimetres)

Bolt blank, one size: M8 x 1 thread
    full-diameter body 8.0; thread region drawn as a plain 6.8 diameter cylinder
    round head 14 diameter x 4 high
    forged under-head fillet radius 0.8, not reworkable
    body length, thread length and any cross hole are machined to your drawing

Plain washer: 1.2 thick, inside diameter 8.4. Up to five per bolt.
Countersunk washer: 2.0 thick, countersunk on one face to clear a 0.8 fillet. One per bolt at most.
    (Either washer type may be fitted wherever it is suitable.)

Self-locking (prevailing torque) nut, M8 x 1: height 7.5.
Castle nut, M8 x 1: height 7.5; slots 3.6 deep in the outer end. The nut can be turned to line a slot up
    with a cross hole.
Cotter pin: 2.0 diameter. It must sit fully within the depth of a castle nut slot.
""")
put("agent/PROMPT.md", """We need the drawing model of the pivot bolt for a control-linkage joint. The bolt is machined from our stock blank and fitted with stock hardware. Design it to NASA-STD-5020B Requirements for Threaded Fastening Systems in Spaceflight Hardware (revision B).

The data is in `/app/data/task/`: `joint.step`, `joint_notes.txt` and `hardware.txt`. Choose the hardware build-up and machine the bolt to suit it. One bolt design and one build-up must work for every joint within the manufacturing tolerances.

Model only the bolt, as one solid, in the coordinate frame of `joint.step`, head on the near-ear side, seated as it sits when installed with the hardware you chose. Include the under-head fillet, the body, the threaded end as a plain cylinder, and any cross hole. Do not include washers, nut, pin or the joint.

Deliver `/app/part.FCStd` containing the visible bolt and `/app/part.py` containing the script that created it.
""")

# ---------------------------------------------------------------- grader
old = open(OLD + "grade.py", encoding="utf-8").read()
framework = old[:old.index("# All axial ranges use")]
a, b = framework.index("REQUIREMENTS = ["), framework.index("MAX_BYTES")
framework = framework[:a] + "REQUIREMENTS = [\n" + "".join(
    f' {{"name": "{n}", "weight": {w}, "interval": None}},\n' for n, w, _ in CHECKS) + "]\n" + framework[b:]

MEASURES = '''# --- measurements on the one bolt solid, in the joint frame ---

T_MIN, T_MAX = 17.4, 18.6
STRUCTURE_Z, STRUCTURE_GAP = 32.5, 0.5
WASHER, COUNTERSUNK = 1.2, 2.0
NUT, SLOT, PIN = 7.5, 3.6, 2.0
PITCH, FILLET = 1.0, 0.8
TOL = 0.005


def vec(x, y, z):
    import FreeCAD
    return FreeCAD.Vector(x, y, z)


def cylinder(r, z0, z1):
    import Part
    return Part.makeCylinder(r, z1 - z0, vec(0, 0, z0))


def annulus(r0, r1, z0, z1):
    return cylinder(r1, z0, z1).cut(cylinder(r0, z0, z1))


def point(r, deg, z):
    return vec(r * math.cos(math.radians(deg)), r * math.sin(math.radians(deg)), z)


def inside(s, r, deg, z):
    return s.isInside(point(r, deg, z), 1e-4, True)


def levels(z0, z1, step):
    n = max(1, int(math.ceil((z1 - z0) / step)))
    return [z0 + (z1 - z0) * k / n for k in range(n + 1)]


def bolt(solids):
    """The one solid, provided it really runs through the joint. Nothing else is measured otherwise."""
    if len(solids) != 1 or not solids[0].isValid():
        raise ValueError("one valid solid required")
    s = solids[0]
    if not all(inside(s, 2.0, a, z) for z in (1.0, 9.0, 17.0) for a in (45, 135, 225, 315)):
        raise ValueError("no bolt through the joint")
    return s


def head_face(s):
    """Underside of the head: the highest point of anything wider than the fillet."""
    wide = s.common(annulus(4.9, 40, -40, 12))
    if wide.Volume < 1.0:
        raise ValueError("no head")
    return wide.BoundBox.ZMax


def measure_single_solid(solids):
    bolt(solids)
    return True


def measure_head_seat(solids):
    s = bolt(solids)
    face = head_face(s)
    return abs(face + COUNTERSUNK) <= 0.05 and all(
        inside(s, r, a, face - 0.3) for r in (5.2, 6.0) for a in range(0, 360, 15))


def measure_head_fillet(solids):
    s = bolt(solids)
    face = head_face(s)
    angles = range(0, 360, 15)
    # A point deep in the corner is metal; a point beyond the fillet arc is not.
    return all(inside(s, 4.07, a, face + 0.07) and not inside(s, 4.4, a, face + 0.4) for a in angles)


def measure_body_grip(solids):
    s = bolt(solids)
    full = all(inside(s, 3.95, a, z) for z in levels(0.0, T_MAX - TOL, 0.2) for a in range(0, 360, 15))
    return full and s.common(annulus(4.01, 40, max(0.0, head_face(s) + FILLET) + TOL, 45)).Volume < 0.01


def nut_span(n):
    inner_min = T_MIN + n * WASHER
    outer_max = T_MAX + n * WASHER + NUT
    return inner_min, outer_max


def runout_ok(s, n):
    inner_min, _ = nut_span(n)
    return s.common(annulus(3.45, 40, inner_min - 2 * PITCH + TOL, 45)).Volume < 0.01


def thread_ok(s, n):
    inner_min, outer_max = nut_span(n)
    if s.BoundBox.ZMax < outer_max + 2 * PITCH - TOL:
        return False
    # Threads fill the whole nut travel. A cross hole may interrupt part of the circle.
    for z in levels(inner_min, outer_max - TOL, 0.1):
        if sum(inside(s, 3.3, a, z) for a in range(0, 360, 10)) < 24:
            return False
    return True


def hole_angles(s):
    """Axis directions of any cross-wise cylindrical face, then a coarse sweep for passages drawn otherwise."""
    angles = []
    for face in s.Faces:
        axis = getattr(face.Surface, "Axis", None)
        if axis is not None and abs(axis.z) < 0.001:
            angles.append(round(math.degrees(math.atan2(axis.y, axis.x)) % 180, 3))
    return sorted(set(angles)) + list(range(0, 180, 3))


def open_line(s, z, a):
    """Cheap rejection: the pin axis and its edges must be empty before the exact cut is worth making."""
    return not any(inside(s, r, d, zz) for r in (0.0, 1.5, 2.8) for d in (a, a + 180) for zz in (z - 0.9, z, z + 0.9))


def pin_ok(s, n):
    """A 2 mm pin passes through the bolt inside the slot depth of the nut at both thickness extremes."""
    import Part
    low = T_MAX + n * WASHER + NUT - SLOT + PIN / 2
    high = T_MIN + n * WASHER + NUT - PIN / 2
    if high < low:
        return False
    angles = hole_angles(s)
    for z in levels(low - TOL, high + TOL, 0.02):
        if s.BoundBox.ZMax < z + PIN / 2 + 0.5:
            continue
        for a in angles:
            if not open_line(s, z, a):
                continue
            u = point(1, a, 0)
            pin = Part.makeCylinder(PIN / 2 - 0.001, 16, vec(-8 * u.x, -8 * u.y, z), u)
            if s.common(pin).Volume > 0.005:
                continue
            # A drilled passage, not a slot or a missing end: metal just beyond it along the axis.
            if inside(s, 2.0, a + 5, z - 1.9) and inside(s, 2.0, a + 5, z + 1.9):
                return True
    return False


def washer_count(s):
    """The build-up that suits this bolt best; the same one is used for every length check."""
    def value(n):
        return 2 * runout_ok(s, n) + 2 * thread_ok(s, n) + 3 * pin_ok(s, n)
    if not hasattr(washer_count, "found"):
        best, found = -1, 0
        for n in range(6):
            got = value(n)
            if got > best:
                best, found = got, n
            if got == 7:
                break
        washer_count.found = found
    return washer_count.found


def measure_runout_clear(solids):
    s = bolt(solids)
    return runout_ok(s, washer_count(s))


def measure_thread_length(solids):
    s = bolt(solids)
    return thread_ok(s, washer_count(s))


def measure_tip_clearance(solids):
    return bolt(solids).BoundBox.ZMax <= STRUCTURE_Z - STRUCTURE_GAP + TOL


def measure_pin_lock(solids):
    s = bolt(solids)
    return pin_ok(s, washer_count(s))


'''
tail = old[old.index("try:\n run(os.environ"):]
put("verifier/grade.py", framework + MEASURES + tail)
put("verifier/report.py", open(OLD + "report.py", encoding="utf-8").read())

# ---------------------------------------------------------------- notes and declaration
rows = {
    "single_solid": "Solver forgets the bolt, or splits it", "head_seat": "no countersunk washer", "head_fillet": "sharp corner",
    "body_grip": "nominal grip", "runout_clear": "body too long", "thread_length": "lead threads forgotten",
    "tip_clearance": "excess length", "pin_lock": "nominal cotter position, or friction lock only",
}
put("references/steps.md", """## Idea
Design a stock-blank pivot bolt and its hardware build-up so that one design works over the whole joint tolerance, with the nut mechanically locked and nothing fouling.

## Deciding clause
NASA-STD-5020B, revision B, 4.7.5 (p.42): bolt grip and the number and type of washers keep internal threads off the incomplete runout threads. Also used: 4.7.3 (p.41) countersunk washer or chamfer for the head fillet; 4.7.4 and Figure 2 (pp.41-42) two pitches of lead past the nut; 4.6.2 (p.38) mechanical locking for a bolt that serves as an axis of rotation. NASA RP-1228 p.26 describes the same grip-and-washer practice.

## Requirements
| Check | Weight | Typical incorrect answer |
|---|---:|---|
""" + "".join(f"| `{n}`: {s} | {w} | {rows[n]} |\n" for n, w, s in CHECKS) + """
## Gold's numbers
Joint 17.4 to 18.6. Three 1.2 washers: nut face no nearer than 21.0, so the body ends between 18.6 and 19.0 (two pitches of runout). Nut outer face at most 29.7, so the end is at least 31.7; structure at 32.5 less 0.5 gives at most 32.0. Four washers would need 32.9. Cotter axis: slot floor at the thickest joint plus 1.0 = 27.1; nut face at the thinnest joint less 1.0 = 27.5. Countersunk washer under the head: head face at z = -2.0. Reference: shoulder 18.8, end 31.85, cotter 27.3.
""")


def number(name, value, quote):
    return {"name": name, "value": value, "unit": "mm", "origin": "handout", "quote": quote}


old_task = json.load(open("C:/Users/Window/Downloads/ZeeRicks1-handoff/workspace/work/cad-2-20261127-0004/box/package/task.json", encoding="utf-8"))
declaration = {
    "idea": "Design a clevis pivot bolt and its hardware build-up for a castle nut and cotter across the whole joint tolerance stack.",
    "deciding_step": "Pick one washer build-up and machine grip, thread, end and cross hole so every joint thickness keeps runout, lead and cotter slot conditions together.",
    "standard": {"doc_id": "nasa-std-5020b", "name": "NASA-STD-5020B Requirements for Threaded Fastening Systems in Spaceflight Hardware", "revision": "B", "clause": "4.7.5",
                 "quote": "the bolt grip and the number and type of washers shall be selected to ensure the internal threads do not encroach on the incomplete runout threads of the fastener"},
    "second_source": old_task["second_source"],
    "numbers": [number("near ear tolerance", 0.15, "near ear  4 +/- 0.15"), number("washer thickness", 1.2, "Plain washer: 1.2 thick"),
                number("fillet radius", 0.8, "under-head fillet radius 0.8"), number("slot depth", 3.6, "slots 3.6 deep"),
                number("structure clearance", 0.5, "at least 0.5 mm between the bolt and the fixed structure")]
    + [n for n in old_task["numbers"] if n["origin"] == "standard"],
    "checks": [{"name": n, "statement": s} for n, _, s in CHECKS],
    "mistakes": {k: {"summary": v[0], "fails": []} for k, v in WRONG.items()},
    "not_used": old_task["not_used"],
}
expected = {"naive_a": ["head_seat"], "naive_b": ["body_grip", "runout_clear", "thread_length"], "naive_c": ["runout_clear"],
            "naive_d": ["thread_length"], "naive_e": ["tip_clearance"], "naive_f": ["pin_lock"], "naive_g": ["pin_lock"], "naive_h": ["head_fillet"]}
for k, v in expected.items():
    declaration["mistakes"][k]["fails"] = v
put("task.json", json.dumps(declaration, indent=1))
put("title.txt", "Linkage pivot bolt: build-up, grip, thread end and cotter")
put("HANDOFF.md", """# Pivot bolt handoff

A new task grown from the earlier flight-link pivot bolt. The solver gets the joint model, tolerances, a stock blank and loose hardware, and must decide the hardware (countersunk washer, washer count, which nut) and then machine one bolt whose shoulder, end and cross hole work at every joint thickness. The three axial windows are 0.4, 0.3 and 0.4 mm wide.

## Number dependency map
| Numbers | Appear in | Source |
|---|---|---|
| members 4/10/4 and tolerances, structure at 32.5, bore 8.1 | joint.step, joint_notes.txt, grader, scripts | designed joint |
| blank, washers, nuts, slot 3.6, cotter 2.0 | hardware.txt, grader, scripts | designed hardware, not a catalogue |
| 2 pitches runout and lead | standard only | NASA-STD-5020B Figure 2, pp.41-42 |
| windows 18.6-19.0, 31.7-32.0, 27.1-27.5 | steps.md, scripts, grader (computed) | derived |

## Edits
Wording may change if every graded obligation stays stated. Any change to a number or check needs the rehearsal again.

## Unverified
No online model run. Hardware dimensions are invented for the task. No engineer has reviewed it. Strength is not graded: the blank has one size. Figure 2 also shows a shear-joint allowance for threads near the last member; the notes override it by requiring full body through all three members.
""")
print("ok")
