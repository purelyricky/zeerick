import FreeCAD, Part
d = FreeCAD.newDocument("p")
o = d.addObject("Part::Feature", "Part")
o.Shape = Part.makeBox(1, 1, 1)
d.recompute()
d.saveAs("/collect/part.FCStd")
