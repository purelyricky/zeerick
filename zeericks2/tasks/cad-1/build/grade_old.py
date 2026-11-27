# Grader. Runs under freecadcmd, started by report.py. Offline; never executes anything from the answer.
import json
import os
import sys
import zipfile

# One entry per check, named as in the steps. interval: [low, high], None = open end; None = yes/no check.
REQUIREMENTS = [
    {"name":"entry_cover","weight":2,"unit":"", "interval":None,"allowance":0.03},
    {"name":"wrap_cover","weight":1,"unit":"", "interval":None,"allowance":0.03},
    {"name":"exit_cover","weight":2,"unit":"", "interval":None,"allowance":0.03},
    {"name":"cable_clearance","weight":2,"unit":"", "interval":None,"allowance":0.03},
    {"name":"spindle_clearance","weight":1,"unit":"", "interval":None,"allowance":0.03},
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
from FreeCAD import Vector

def occupied(solids, r, angle, z, tol=0.005):
    v=Vector(r*math.cos(math.radians(angle)),r*math.sin(math.radians(angle)),z)
    return any(s.isInside(v,tol,True) for s in solids)

def cover(solids,angles):
    return all(occupied(solids,r,a,2.2) for a in angles for r in (12.08,12.2,12.4,12.6,12.8,13.0,13.2,13.4,13.52))

def measure_entry_cover(solids): return cover(solids,range(0,31,1))
def measure_wrap_cover(solids): return cover(solids,range(31,150,1))
def measure_exit_cover(solids): return cover(solids,range(150,181,1))
def measure_cable_clearance(solids):
    # Upper cable envelope is z=0.80 mm. Check material is absent with 0.03 mm of clearance.
    return all(not occupied(solids,r,a,z) for a in range(0,181,5)
               for r,z in ((12.8,0.83),(12.4,0.73),(13.2,0.73),(12.8,-0.83)))
def measure_spindle_clearance(solids):
    return (all(not occupied(solids,r,a,2.2) for r in (0,1,2.50) for a in (0,60,120,180,240,300))
            and all(not occupied(solids,9,a,-1.35) for a in (0,60,120,180,240,300)))

# freecadcmd passes no arguments reliably; report.py hands the two paths over in these variables.
try:
    run(os.environ["GRADE_ANSWER"], os.environ["GRADE_RESULT"])
except InfraError as e:
    sys.stderr.write("infrastructure error: %s" % e + chr(10))
    sys.exit(3)
