# Grader. Runs under freecadcmd, started by report.py. Offline; never executes anything from the answer.
import json
import os
import sys
import zipfile

# One entry per check, named as in the steps. interval: [low, high], None = open end; None = yes/no check.
REQUIREMENTS = [
    {"name":"entry_cover","weight":2,"unit":"", "interval":None},
    {"name":"wrap_cover","weight":1,"unit":"", "interval":None},
    {"name":"exit_cover","weight":2,"unit":"", "interval":None},
    {"name":"cable_clearance","weight":2,"unit":"", "interval":None},
    {"name":"pulley_clearance","weight":2,"unit":"", "interval":None},
    {"name":"spindle_clearance","weight":1,"unit":"", "interval":None},
    {"name":"mounted","weight":1,"unit":"", "interval":None},
]
MAX_BYTES = 200 * 1024 * 1024
MAX_UNCOMPRESSED = 1024 * 1024 * 1024
MAX_ENTRIES = 5000


class InfraError(Exception):
    """The grader itself is broken (missing rules or scene). Never scored against the candidate."""


class Rejected(Exception):
    """The candidate file is unusable. Scores zero with a category."""

    def __init__(self, category, message):
        Exception.__init__(self, message)
        self.category = category


def check_archive(path):
    """Bounded, macro-free inspection of an FCStd (a ZIP). Raises Rejected."""
    if not os.path.isfile(path):
        raise Rejected("no_answer_file", "no file at %s" % path)
    size = os.path.getsize(path)
    if size == 0:
        raise Rejected("build_failed", "empty file, cannot be opened")
    if size > MAX_BYTES:
        raise Rejected("tampering", "file larger than %d bytes" % MAX_BYTES)
    try:
        with zipfile.ZipFile(path) as z:
            infos = z.infolist()
            if len(infos) > MAX_ENTRIES:
                raise Rejected("tampering", "too many archive entries")
            if sum(i.file_size for i in infos) > MAX_UNCOMPRESSED:
                raise Rejected("tampering", "archive expands beyond the limit")
            for i in infos:
                n = i.filename
                if n.startswith("/") or ".." in n.replace("\\", "/").split("/"):
                    raise Rejected("tampering", "unsafe entry name %r" % n)
                if n.lower().endswith((".py", ".fcmacro", ".sh", ".exe", ".dll", ".so")):
                    raise Rejected("tampering", "executable content in archive: %r" % n)
            if "Document.xml" not in [i.filename for i in infos]:
                raise Rejected("build_failed", "not an FCStd document (no Document.xml)")
    except zipfile.BadZipFile:
        raise Rejected("build_failed", "not a readable FCStd archive")


def visible_solids(doc):
    """Solids of objects the saved file marks visible. Hidden helpers, sketches and consumed features are skipped."""
    out = []
    for obj in doc.Objects:
        shape = getattr(obj, "Shape", None)
        if shape is None or shape.isNull():
            continue
        if not getattr(obj, "Visibility", True):
            continue
        # Skip objects consumed by a visible parent feature (Body children, boolean inputs): only top-level results count.
        if any(getattr(p, "Visibility", False) and hasattr(p, "Shape") and not p.Shape.isNull() and p is not obj for p in obj.InList if p.TypeId != "App::DocumentObjectGroup"):
            continue
        out.extend(shape.Solids)
    return out


def evaluate(solids):
    """Run every requirement. A shape a check cannot measure fails that check only."""
    checks = []
    for req in REQUIREMENTS:
        entry = {"name": req["name"], "weight": req["weight"]}
        fn = globals().get("measure_" + req["name"])
        if fn is None:
            raise InfraError("no measure_%s function" % req["name"])
        try:
            value = fn(solids)
        except Exception as e:
            entry.update(passed=False, category="not_measured", detail="not measured: %s: %s" % (type(e).__name__, e))
            checks.append(entry)
            continue
        interval = req.get("interval")
        unit = req.get("unit", "")
        if isinstance(value, bool) or interval is None:
            ok = bool(value)
            entry["detail"] = "holds" if ok else "condition not met"
        else:
            lo, hi, a = interval[0], interval[1], req.get("allowance", 0)
            ok = (lo is None or value >= lo - a) and (hi is None or value <= hi + a)
            entry["detail"] = "measured %s %s, need [%s, %s] +/- %s" % (value, unit, lo, hi, a)
        entry["passed"] = bool(ok)
        checks.append(entry)
    return checks


def run(answer_path, out_path):
    if not REQUIREMENTS:
        raise InfraError("REQUIREMENTS is empty")
    result = {"category": None, "checks": []}
    try:
        check_archive(answer_path)
        import FreeCAD

        try:
            doc = FreeCAD.openDocument(answer_path)  # macros never run on open; archive was screened above
        except Exception as e:
            raise Rejected("build_failed", "cannot be opened: %s" % e)
        solids = visible_solids(doc)
        if not solids:
            raise Rejected("build_failed", "no visible solids in the document")
        result["checks"] = evaluate(solids)
        failed = [c for c in result["checks"] if not c["passed"]]
        result["category"] = None if not failed else ("not_measured" if all(c.get("category") == "not_measured" for c in failed) else "wrong_answer")
    except Rejected as r:
        result["category"] = r.category
        result["checks"] = [{"name": q["name"], "weight": q["weight"], "passed": False, "detail": "%s: %s" % (r.category, r)} for q in REQUIREMENTS]
    tmp = out_path + ".tmp"
    with open(tmp, "w") as f:
        json.dump(result, f, indent=2)
    os.replace(tmp, out_path)


# --- measure functions: one per requirement, take the visible solids, return a number or a bool ---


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


def pulley_solid():
    def ring(ro, ri, half):
        base = V(0, 0, -half)
        return Part.makeCylinder(ro, 2 * half, base).cut(Part.makeCylinder(ri, 2 * half, base))
    body = ring(4.5, 2.6, 2.5).fuse(ring(10.5, 4.5, 0.8)).fuse(ring(14.0, 10.5, 1.5))
    # Groove: round floor (bottom radius 12.0, floor radius 0.9) opening straight out to the rim.
    floor = Part.makeTorus(12.9, 0.9)
    return body.cut(floor).cut(ring(14.5, 12.9, 0.9)).removeSplitter()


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


# freecadcmd passes no arguments reliably; report.py hands the two paths over in these variables.
try:
    run(os.environ["GRADE_ANSWER"], os.environ["GRADE_RESULT"])
except InfraError as e:
    sys.stderr.write("infrastructure error: %s" % e + chr(10))
    sys.exit(3)
