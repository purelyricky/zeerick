import json,os,subprocess,sys
OUT='/app'
WRITES=('part.FCStd','part.py','scene.FCStd','rules.json')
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
 hole=Part.makeCylinder(1.12,9,V(-4.5,0,30.5),V(1,0,0))
 add(doc,'Pivot_bolt',bolt.cut(hole).removeSplitter())
def reference(doc):
 for n,z,h in [('Near_ear',0,5),('Moving_link',5,11),('Far_ear',16,5)]:
  add(doc,n,Part.makeCylinder(12,h,V(0,0,z)).cut(Part.makeCylinder(4,h,V(0,0,z))))
 add(doc,'Washer_envelope',Part.makeCylinder(6,2,V(0,0,21)).cut(Part.makeCylinder(3.4,2,V(0,0,21))))
 add(doc,'Nut_envelope',Part.makeCylinder(6,5,V(0,0,23)).cut(Part.makeCylinder(3.4,5,V(0,0,23))))
doc=A.newDocument('part');build(doc);doc.recompute();doc.saveAs(OUT+'/part.FCStd')
with open(os.path.abspath(__file__)) as f,open(OUT+'/part.py','w') as g:g.write(f.read())
scene=A.newDocument('scene');reference(scene);scene.recompute();scene.saveAs(OUT+'/scene.FCStd')
with open(OUT+'/rules.json','w') as f:json.dump({'requirements':[{'name':x,'weight':1} for x in ['single_bolt','head_capture','bearing_fit','nut_seat','pin_passage']]},f)
