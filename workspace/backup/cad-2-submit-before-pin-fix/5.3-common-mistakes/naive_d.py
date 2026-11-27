# Nut is engaged but the end does not project enough for full lead threads and an outboard cotter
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
 head=Part.makeCylinder(6,3,V(0,0,-3))
 shank=Part.makeCylinder(4,22,V(0,0,0))
 thread=Part.makeCylinder(3.25,9.8,V(0,0,22))
 bolt=head.fuse(shank).fuse(thread)
 bolt=bolt
 pin=Part.makeCylinder(1.09,12,V(-6,0,30.4),V(1,0,0))
 add(doc,'Replaceable_pivot_bolt',bolt.cut(pin).removeSplitter())
doc=A.newDocument('part');build(doc);doc.recompute();doc.saveAs(OUT+'/part.FCStd')
with open(os.path.abspath(__file__)) as f,open(OUT+'/part.py','w') as g:g.write(f.read())
