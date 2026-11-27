# Grader. Runs under freecadcmd, started by report.py. Offline; never executes anything from the answer.
# The grader image keeps gold.py's scene.FCStd, rules.json and truth.FCStd (the correct part) in hidden/ beside this file.
import json
import os
import sys
import zipfile
import math

# One entry per check, named as in the steps. interval: [low, high], None = open end; None = yes/no check.
REQUIREMENTS = [
 {"name": n, "weight": 1, "interval": None} for n in
 ("single_bolt", "head_capture", "bearing_fit", "nut_seat", "pin_passage")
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


# --- Geometric checks on the exported solid only. ---
def bolt(solids):
 if len(solids)!=1 or not solids[0].isValid():
  raise ValueError('expected one valid visible solid')
 return solids[0]

def inside(s,x,y,z):
 import FreeCAD as A
 return s.isInside(A.Vector(x,y,z),0.025,False)

def measure_single_bolt(solids):
 return len(solids)==1 and solids[0].isValid() and len(solids[0].Solids)==1

def measure_head_capture(solids):
 s=bolt(solids);bb=s.BoundBox
 return (-5.05<=bb.ZMin<=-2 and bb.ZMax<=35.05 and
         all(inside(s,x,y,-0.4) for x,y in [(0,0),(4.5,0),(-4.5,0),(0,4.5),(0,-4.5)]) and
         all(not inside(s,x,y,0.35) for x,y in [(4.5,0),(-4.5,0),(0,4.5),(0,-4.5)]))

def measure_bearing_fit(solids):
 s=bolt(solids)
 for z in (1,4.8,5.2,10,15.8,16.2,20.8):
  for x,y in ((0,0),(3,0),(-3,0),(0,3),(0,-3)):
   if not inside(s,x,y,z):return False
  for x,y in ((4.08,0),(-4.08,0),(0,4.08),(0,-4.08)):
   if inside(s,x,y,z):return False
 return True

def measure_nut_seat(solids):
 s=bolt(solids)
 for z in (23.5,25.5,27.5,29,33):
  for x,y in ((0,0),(2.5,0),(-2.5,0),(0,2.5),(0,-2.5)):
   if not inside(s,x,y,z):return False
  for x,y in ((3.55,0),(-3.55,0),(0,3.55),(0,-3.55)):
   if inside(s,x,y,z):return False
 return s.BoundBox.ZMax>=33

def measure_pin_passage(solids):
 import FreeCAD as A, Part
 s=bolt(solids)
 # Search independent of cross-drill azimuth. A pin-sized cylinder must pass
 # right through the solid within a seat-accessible portion of the end.
 for z in (29.5,30,30.5,31,31.5,32):
  for i in range(12):
   t=math.pi*i/12;u=A.Vector(math.cos(t),math.sin(t),0)
   probe=Part.makeCylinder(.90,7.5,A.Vector(-3.75*u.x,-3.75*u.y,z),u)
   if s.common(probe).Volume<.12:
    # Exclude an empty protruding tube or an open slot instead of a cross-drill.
    if sum(inside(s,3*math.cos(2*math.pi*j/12),3*math.sin(2*math.pi*j/12),z)
           for j in range(12))>=7:
     return True
 return False

# freecadcmd passes no arguments reliably; report.py hands the two paths over in these variables.
try:
    run(os.environ["GRADE_ANSWER"], os.environ["GRADE_RESULT"])
except InfraError as e:
    sys.stderr.write("infrastructure error: %s" % e + chr(10))
    sys.exit(3)
