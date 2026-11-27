# Reliance on prevailing torque instead of mechanical retention
import json,os,subprocess,sys
OUT='/app'
WRITES=('part.FCStd','part.py')
try:
 import FreeCAD as A, Part
except ImportError:
 p=subprocess.run(['freecadcmd',os.path.abspath(__file__)])
 sys.exit(0 if p.returncode==0 and all(os.path.isfile(os.path.join(OUT,n)) for n in WRITES) else 1)
V=A.Vector
def add(doc,name,shape):
 o=doc.addObject('PartDesign::Feature',name);o.Shape=shape;return o
def build(doc):
 head=Part.makeCylinder(6,3.5,V(0,0,-3.5))
 shank=Part.makeCylinder(3.9,23,V(0,0,0))
 tail=Part.makeCylinder(3.25,11,V(0,0,23))
 bolt=head.fuse(shank).fuse(tail)
 hole=Part.makeCylinder(0.01,9,V(-4.5,0,30.5),V(1,0,0))
 add(doc,'Pivot_bolt',bolt.cut(hole).removeSplitter())
doc=A.newDocument('part');build(doc);doc.recompute();doc.saveAs(OUT+'/part.FCStd')
with open(os.path.abspath(__file__)) as f,open(OUT+'/part.py','w') as g:g.write(f.read())
