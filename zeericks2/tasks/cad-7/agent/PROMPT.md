We need the drawing model of the pivot bolt for a control-linkage joint. The bolt is machined from our stock blank and fitted with stock hardware. Design it to NASA-STD-5020B Requirements for Threaded Fastening Systems in Spaceflight Hardware (revision B).

The data is in `/app/data/task/`: `joint.step`, `joint_notes.txt` and `hardware.txt`. Choose the hardware build-up and machine the bolt to suit it. One bolt design and one build-up must work for every joint within the manufacturing tolerances.

Model only the bolt, as one solid, in the coordinate frame of `joint.step`, head on the near-ear side, seated as it sits when installed with the hardware you chose. Include the under-head fillet, the body, the threaded end as a plain cylinder, and any cross hole. Do not include washers, nut, pin or the joint.

Deliver `/app/part.FCStd` containing the visible bolt and `/app/part.py` containing the script that created it.
