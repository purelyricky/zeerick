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
 ("single_bolt", "head_capture", "bore_clear", "shear_capacity", "grip_stack", "runout_clear", "nut_threads", "pin_passage")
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


# All axial ranges use the handout's worst-case tolerance envelope. Every
# material-presence/interference check covers an entire Boolean solid.
def bolt(solids):
 if len(solids)!=1 or not solids[0].isValid() or len(solids[0].Solids)!=1:
  raise ValueError('one valid solid required')
 return solids[0]

def cylinder(radius,z0,z1):
 import FreeCAD as A, Part
 return Part.makeCylinder(radius,z1-z0,A.Vector(0,0,z0))

def annulus(r0,r1,z0,z1):
 return cylinder(r1,z0,z1).cut(cylinder(r0,z0,z1))

def present(s,r,z0,z1,allow=.02):
 return cylinder(r,z0,z1).cut(s).Volume<allow

def clear(s,r0,z0,z1,allow=.02):
 return s.common(annulus(r0,20,z0,z1)).Volume<allow

def measure_single_bolt(solids):
 return len(solids)==1 and solids[0].isValid() and len(solids[0].Solids)==1

def stock_pair(s):
 # The matched stock profiles have full-size bearing through the thickest
 # stack, and the corresponding reduced nominal envelope through every nut.
 for shank,thread in ((4.,3.25),(4.5,3.75)):
  if (present(s,shank-.001,.01,21.6,.02) and
      clear(s,shank+.005,.01,21.6,.02) and
      present(s,thread-.001,24.4,30.6,.02) and
      clear(s,thread+.005,24.4,30.6,.02)):
   return shank,thread
 return None

def measure_head_capture(solids):
 s=bolt(solids); b=s.BoundBox
 # A substantial, supported bearing head: 11 mm diameter, 2 mm thick.
 return (b.ZMin>=-5.001 and b.ZMax<=38.001 and
         present(s,5.5,-2.,-.001,.02) and
         s.common(annulus(5.001,20,-.002,0)).Volume>.02)

def measure_bore_clear(solids):
 s=bolt(solids)
 return clear(s,5.001,0,21.6) and present(s,.15,.01,21.59)

def measure_shear_capacity(solids):
 s=bolt(solids)
 # Required radius sqrt((9000/2)*1.5*1.2/(240*pi)) = 3.2776 mm.
 return present(s,3.277,4.8,5.2,.005) and present(s,3.277,15.6,16.4,.005)

def measure_grip_stack(solids):
 return stock_pair(bolt(solids)) is not None

def measure_runout_clear(solids):
 s=bolt(solids)
 # Two washers; earliest nut face at 20.4+4 = 24.4 mm.
 # Shoulder ends by 22.4 mm, leaving two pitches of runout.
 return clear(s,3.755,22.401,30.6,.005)

def measure_nut_threads(solids):
 s=bolt(solids)
 return (s.BoundBox.ZMax>=32.599 and
         present(s,2.499,24.4,30.6,.02) and
         clear(s,3.755,24.4,30.6,.005))

def measure_pin_passage(solids):
 import FreeCAD as A, Part
 s=bolt(solids)
 # Probe the whole void, independent of face type. Face centers, corners
 # and midpoint levels accommodate round and prismatic cross passages.
 levels=set()
 for face in s.Faces:
  levels.add(round(face.CenterOfMass.z,3))
  zs=[v.Point.z for v in face.Vertexes]
  if zs:levels.add(round((min(zs)+max(zs))/2,3))
 for z in sorted(levels):
  if z-1.0<30.6 or z+1.0>s.BoundBox.ZMax+.001:continue
  for x,y in ((1,0),(0,1),(.7071067812,.7071067812),(.7071067812,-.7071067812)):
   u=A.Vector(x,y,0)
   pin=Part.makeCylinder(1.0,12,A.Vector(-6*x,-6*y,z),u)
   if s.common(pin).Volume>.005:continue
   if cylinder(2.0,z-1.0,z+1.0).cut(pin).cut(s).Volume<2.5:
    return True
 return False

try:
 run(os.environ['GRADE_ANSWER'], os.environ['GRADE_RESULT'])
except InfraError as e:
 sys.stderr.write('infrastructure error: %s\n' % e)
 sys.exit(3)
