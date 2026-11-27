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
 head=Part.makeCylinder(6,3,V(0,0,-3))
 shank=Part.makeCylinder(4,22,V(0,0,0))
 thread=Part.makeCylinder(3.25,13.5,V(0,0,22))
 bolt=head.fuse(shank).fuse(thread)
 pin=Part.makeCylinder(1.09,12,V(-6,0,33),V(1,0,0))
 add(doc,'Replaceable_pivot_bolt',bolt.cut(pin).removeSplitter())
def reference(doc):
 for name,z,h in [('Near_ear',0,5),('Pivot_link',5,11),('Far_ear',16,5)]:
  add(doc,name,Part.makeCylinder(12,h,V(0,0,z)).cut(Part.makeCylinder(5,h,V(0,0,z))))
 add(doc,'Possible_two_washers',Part.makeCylinder(7,4,V(0,0,21)).cut(Part.makeCylinder(3.4,4,V(0,0,21))))
 add(doc,'Nut',Part.makeCylinder(7,5,V(0,0,25)).cut(Part.makeCylinder(3.4,5,V(0,0,25))))
doc=A.newDocument('part');build(doc);doc.recompute();doc.saveAs(OUT+'/part.FCStd')
with open(os.path.abspath(__file__)) as f,open(OUT+'/part.py','w') as g:g.write(f.read())
scene=A.newDocument('scene');reference(scene);scene.recompute();scene.saveAs(OUT+'/scene.FCStd')
with open(OUT+'/rules.json','w') as f:json.dump({'requirements':[{'name':x,'weight':1} for x in ['single_bolt','head_capture','bore_clear','shear_capacity','grip_stack','runout_clear','nut_threads','pin_passage']]},f)
