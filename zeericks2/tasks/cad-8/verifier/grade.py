# Grader. Runs under freecadcmd, started by report.py. Offline; never executes anything from the answer.
# All geometry limits are written in this file.
import json
import os
import sys
import zipfile
import math

# One entry per check, named as in the steps. interval: [low, high], None = open end; None = yes/no check.
REQUIREMENTS = [
 {"name": "arm_part", "weight": 1, "interval": None},
 {"name": "holes_edge", "weight": 1, "interval": None},
 {"name": "static_margin", "weight": 3, "interval": None},
 {"name": "holding_margin", "weight": 2, "interval": None},
 {"name": "stop_load", "weight": 2, "interval": None},
 {"name": "collar_clear", "weight": 1, "interval": None},
 {"name": "travel_clear", "weight": 2, "interval": None},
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


# --- measurements on the one arm solid, in the hinge frame, stowed ---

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


try:
 run(os.environ['GRADE_ANSWER'], os.environ['GRADE_RESULT'])
except InfraError as e:
 sys.stderr.write('infrastructure error: %s\n' % e)
 sys.exit(3)
