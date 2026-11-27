# Grader. Runs under freecadcmd, started by report.py. Offline; never executes anything from the answer.
# The grader image keeps gold.py's scene.FCStd, rules.json and truth.FCStd (the correct part) in hidden/ beside this file.
import json
import os
import sys
import zipfile
import math

# One entry per check, named as in the steps. interval: [low, high], None = open end; None = yes/no check.
REQUIREMENTS = [
 {"name": "single_solid", "weight": 1, "interval": None},
 {"name": "head_seat", "weight": 2, "interval": None},
 {"name": "head_fillet", "weight": 1, "interval": None},
 {"name": "body_grip", "weight": 2, "interval": None},
 {"name": "runout_clear", "weight": 2, "interval": None},
 {"name": "thread_length", "weight": 2, "interval": None},
 {"name": "tip_clearance", "weight": 1, "interval": None},
 {"name": "pin_lock", "weight": 3, "interval": None},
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


# --- measurements on the one bolt solid, in the joint frame ---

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


try:
 run(os.environ['GRADE_ANSWER'], os.environ['GRADE_RESULT'])
except InfraError as e:
 sys.stderr.write('infrastructure error: %s\n' % e)
 sys.exit(3)
