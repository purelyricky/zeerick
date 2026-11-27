import FreeCAD as A,Part
s=A.openDocument('/app/scene.FCStd')
Part.export(s.Objects,'/app/package/environment/data/task/linkage.step')
