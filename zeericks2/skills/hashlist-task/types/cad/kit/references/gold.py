# Builds the answer. Runs as `python3` from /app; python3 cannot import FreeCAD, so it runs itself under freecadcmd.
# The grader image also runs this file at build time, WITHOUT any handout: build every shape from numbers written here.
import json
import os
import subprocess
import sys

OUT = "/app"
WRITES = ("part.FCStd", "part.py", "scene.FCStd", "rules.json")

try:
    import FreeCAD
    import Part
except ImportError:
    done = subprocess.run(["freecadcmd", os.path.abspath(__file__)])
    # freecadcmd can exit 0 after a script error, so success means the files exist.
    sys.exit(0 if done.returncode == 0 and all(os.path.isfile(os.path.join(OUT, n)) for n in WRITES) else 1)


def build(doc):
    # TODO: add the finished solids to doc.
    raise NotImplementedError


def reference(scene):
    # TODO: add the geometry the checks refer to, each as its own object with a Label the grader looks up:
    # mating parts, keep-out zones (where no material may be), must-fill zones (where material must be).
    # Build zones from the DERIVED values (the cable route, the guard extent...), so a solver who derives them wrong fails.
    # Example: o = scene.addObject("Part::Feature", "pulley_envelope"); o.Label = "pulley_envelope"; o.Shape = Part.makeCylinder(...)
    raise NotImplementedError


# Handout STEP files are made by a separate script with shape.exportStep(path) (never Part.export on a plain shape:
# it wrote a header-only file), then checked with references/step_readback.py.
doc = FreeCAD.newDocument("part")
build(doc)
doc.recompute()
doc.saveAs(os.path.join(OUT, "part.FCStd"))
with open(os.path.abspath(__file__)) as f, open(os.path.join(OUT, "part.py"), "w") as g:
    g.write(f.read())
scene = FreeCAD.newDocument("scene")
reference(scene)
scene.recompute()
scene.saveAs(os.path.join(OUT, "scene.FCStd"))
with open(os.path.join(OUT, "rules.json"), "w") as f:
    json.dump({"requirements": []}, f, indent=1)  # TODO: each check's name, weight, limits and allowance
