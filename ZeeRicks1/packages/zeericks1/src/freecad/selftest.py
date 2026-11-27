# ZeeRicks1 FreeCAD selftest. Runs under freecadcmd. ZR_ARGS = [out_dir]. Writes selftest-freecad.json into out_dir.
import json
import os
import time
import zipfile

import FreeCAD
import Part

ARGS = json.loads(os.environ.get("ZR_ARGS", "[]"))
OUT = ARGS[0] if ARGS else "selftest"
os.makedirs(OUT, exist_ok=True)
res = {"version": ".".join(str(x) for x in FreeCAD.Version()[:3]), "checks": {}, "observations": {}}


def chk(name, ok, detail=""):
    res["checks"][name] = {"ok": bool(ok), "detail": str(detail)}


def visible_solids(doc):
    out = []
    for o in doc.Objects:
        if getattr(o, "Shape", None) is not None and not o.Shape.isNull() and getattr(o, "Visibility", True):
            out.extend(o.Shape.Solids)
    return out


try:
    # 1. build a box, save it as FCStd
    doc = FreeCAD.newDocument("zr1st")
    box = doc.addObject("Part::Box", "Box")
    box.Length, box.Width, box.Height = 10, 20, 30
    doc.recompute()
    path = os.path.join(OUT, "box.FCStd")
    doc.saveAs(path)
    FreeCAD.closeDocument(doc.Name)
    chk("build a box and save it as FCStd", os.path.isfile(path) and os.path.getsize(path) > 0, os.path.getsize(path))

    # 2. what the saved file contains and marks as visible
    with zipfile.ZipFile(path) as z:
        names = z.namelist()
    res["observations"]["fcstd_entries"] = names
    res["observations"]["has_GuiDocument_xml"] = "GuiDocument.xml" in names

    # 3. reopen, count visible solids
    t0 = time.time()
    d2 = FreeCAD.openDocument(path)
    solids = visible_solids(d2)
    t_open = time.time() - t0
    chk("reopen and count visible solids", len(solids) == 1, "visible solids=%d objects=%d" % (len(solids), len(d2.Objects)))
    vol = solids[0].Volume if solids else -1
    chk("volume of the reopened box is 6000 mm^3", abs(vol - 6000.0) < 1e-6, vol)
    res["observations"]["visibility_property"] = [(o.Name, bool(getattr(o, "Visibility", None))) for o in d2.Objects]

    # 4. a hidden object must not count
    d2.Box.Visibility = False
    chk("a hidden object is excluded from the visible count", len(visible_solids(d2)) == 0, "after Visibility=False")
    d2.Box.Visibility = True

    # 5. STEP round trip
    step = os.path.join(OUT, "box.step")
    solids[0].exportStep(step)
    s = Part.read(step)
    chk("read a STEP file back", len(s.Solids) == 1 and abs(s.Volume - 6000.0) < 1e-3, "solids=%d volume=%s" % (len(s.Solids), s.Volume))

    # 6. no macro runs when a document is opened
    marker = os.path.join(OUT, "MACRO_RAN")
    evil = os.path.join(OUT, "evil.FCStd")
    with zipfile.ZipFile(path) as zin, zipfile.ZipFile(evil, "w") as zout:
        for n in zin.namelist():
            zout.writestr(n, zin.read(n))
        zout.writestr("Autorun.FCMacro", "open(%r, 'w').write('ran')\n" % marker)
        zout.writestr("Autorun.py", "open(%r, 'w').write('ran')\n" % marker)
    try:
        FreeCAD.openDocument(evil)
    except Exception as e:  # opening may fail or succeed; either way the marker must not appear
        res["observations"]["evil_open_exception"] = str(e)
    chk("no macro runs on open", not os.path.exists(marker), "marker file absent" if not os.path.exists(marker) else "MACRO EXECUTED")

    # 7. time a trivial grade: open, measure a boolean common
    t0 = time.time()
    d3 = FreeCAD.openDocument(path)
    a = visible_solids(d3)[0]
    b = Part.makeBox(5, 5, 5)
    common = a.common(b).Volume
    res["observations"]["trivial_grade_seconds"] = round(time.time() - t0, 3)
    res["observations"]["open_seconds"] = round(t_open, 3)
    chk("boolean measurement works", abs(common - 125.0) < 1e-6, common)
except Exception as e:  # report instead of crashing so the selftest can say what failed
    chk("selftest ran to completion", False, "%s: %s" % (type(e).__name__, e))

with open(os.path.join(OUT, "selftest-freecad.json"), "w") as f:
    json.dump(res, f, indent=2)
print("selftest-freecad done")
