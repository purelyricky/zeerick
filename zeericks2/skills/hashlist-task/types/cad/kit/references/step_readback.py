# Reads every STEP handout back the way the solver will, and prints solids, volume and size. Run under freecadcmd:
#   freecadcmd references/step_readback.py        (from the task folder; reads task/*.step)
# A file with no solid or zero volume is the defect the platform sent back. Write STEP with shape.exportStep(path):
# Part.export([shape], path) on a plain shape wrote a header-only file in FreeCAD 1.1.
import glob
import os
import sys

import Part

bad = 0
for path in sorted(glob.glob(os.path.join(os.getcwd(), "task", "*.st*p"))):
    shape = Part.Shape()
    shape.read(path)
    vol = sum(s.Volume for s in shape.Solids)
    bb = shape.BoundBox
    ok = len(shape.Solids) > 0 and vol > 1e-6
    bad += not ok
    print("%s %s: %d solid(s), volume %.3f mm3, box %.2f x %.2f x %.2f" % ("ok  " if ok else "FAIL", os.path.basename(path), len(shape.Solids), vol, bb.XLength, bb.YLength, bb.ZLength))
sys.exit(1 if bad else 0)
