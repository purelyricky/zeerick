# a different valid design: square outside, longer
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
    L = 12
    body = Part.makeBox(16, 16, L, FreeCAD.Vector(-8, -8, 0)).cut(Part.makeCylinder(10.25 / 2.0, L))
    doc.addObject("Part::Feature", "Sleeve").Shape = body


def reference(scene):
    scene.addObject("Part::Feature", "Pin").Shape = Part.makeCylinder(5, 20)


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
