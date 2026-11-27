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


# --- Boolean inspection of the exported solid against the stated assembly interfaces. ---
def bolt(solids):
 if len(solids)!=1 or not solids[0].isValid():
  raise ValueError('expected one valid visible solid')
 return solids[0]

def cylinder(radius, z0, z1):
 import FreeCAD as A, Part
 return Part.makeCylinder(radius,z1-z0,A.Vector(0,0,z0))

def annulus(r0,r1,z0,z1):
 return cylinder(r1,z0,z1).cut(cylinder(r0,z0,z1))

def measure_single_bolt(solids):
 return len(solids)==1 and solids[0].isValid() and len(solids[0].Solids)==1

def measure_head_capture(solids):
 s=bolt(solids); b=s.BoundBox
 # 0.01 mm envelope allowance; face contact is tested as a volumetric annulus
 # immediately below the ear's entrance face, never by prescribing head depth.
 return (b.ZMin>=-5.01 and b.ZMin<-.01 and b.ZMax<=35.01 and
         s.common(annulus(4.01,max(5,2*max(abs(b.XMin),abs(b.XMax),abs(b.YMin),abs(b.YMax))),-.02,0)).Volume>.01)

def measure_bearing_fit(solids):
 s=bolt(solids)
 # The entire swept annulus of all three bores, not seven meridional sections.
 # 0.01 mm radial allowance; 0.001 mm^3 Boolean numerical tolerance.
 if s.common(annulus(4.01,20,0,21)).Volume>.001:
  return False
 # A connected centered bearing shaft must run from the head to the far ear.
 # This small core excludes eccentric, hollow or discontinuous shafts, without
 # prescribing the freely selected outer bearing diameter.
 return cylinder(.10,.01,20.99).cut(s).Volume<.001

def measure_nut_seat(solids):
 s=bolt(solids)
 # 6.5 mm nominal outside diameter: 0.02 mm radial allowance for a
 # simplified unthreaded CAD envelope; a central seat core must be present.
 # The full z=23..28 nut height is measured, without mandating a tail to z=33.
 return (s.common(annulus(3.27,20,23,28)).Volume<.001 and
         cylinder(3.20,23,28).cut(s).Volume<.01 and
         s.BoundBox.ZMax>28.01)

def pin_centers(s):
 # Edge extrema add centers at arbitrary heights that may fall between grid
 # stations. The grid also handles faceted, spline and split-edge cross-drills.
 z={29+i*.25 for i in range(25)}
 for e in s.Edges:
  b=e.BoundBox
  for h in ((b.ZMin+b.ZMax)/2,b.ZMin+1,b.ZMax-1):
   if 29<=h<=34: z.add(h)
 for face in s.Faces:
  surface=face.Surface
  axis=getattr(surface,'Axis',None)
  radius=getattr(surface,'Radius',None)
  if axis is not None and radius is not None and abs(axis.z)<.01 and .98<=radius<=3:
   h=face.CenterOfMass.z
   if 29<=h<=34: z.add(h)
 return sorted(z)

def pin_directions(s):
 import FreeCAD as A
 directions=[A.Vector(math.cos(math.pi*i/24),math.sin(math.pi*i/24),0) for i in range(24)]
 for face in s.Faces:
  surface=face.Surface
  axis=getattr(surface,'Axis',None)
  radius=getattr(surface,'Radius',None)
  if axis is not None and radius is not None and abs(axis.z)<.01 and .98<=radius<=3:
   directions.insert(0,A.Vector(axis.x,axis.y,0))
 return directions

def measure_pin_passage(solids):
 import FreeCAD as A, Part
 s=bolt(solids)
 # A nominal 2 mm cotter requires a through void of radius >= 0.99 mm
 # (0.01 mm radial modeling allowance) across the nominal threaded end.
 # A lock at any accessible angle/height is accepted, subject to pin clearance
 # past the z=28 nut face and the z=35 axial envelope.
 for z in pin_centers(s):
  if z-0.99<28-.01 or z+0.99>s.BoundBox.ZMax+.01: continue
  for u in pin_directions(s):
   probe=Part.makeCylinder(.99,8,A.Vector(-4*u.x,-4*u.y,z),u)
   if s.common(probe).Volume<.01:
    # Require retained material on the projecting nominal tail, not an
    # empty gap or a vanishingly thin tube mistaken for a drilled passage.
    outer=cylinder(3.20,z-.99,z+.99).cut(probe)
    if outer.cut(s).Volume<7:
     return True
 return False

# freecadcmd passes no arguments reliably; report.py hands the two paths over in these variables.
try:
    run(os.environ["GRADE_ANSWER"], os.environ["GRADE_RESULT"])
except InfraError as e:
    sys.stderr.write("infrastructure error: %s" % e + chr(10))
    sys.exit(3)
