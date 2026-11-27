Design the spring arm for our deployment hinge: choose where the spring pin sits on the arm. The mechanism is built to NASA-STD-5017B Design and Development Requirements for Mechanisms (revision B); take the torque margin method and its safety factors from there.

The data is in `/app/data/task/`: `hinge.step`, `hinge_notes.txt` and `torque_data.txt`. With both springs fitted, the drive must have the required static and holding margins with any springs within tolerance, without overloading the stop, and nothing may foul over the travel.

Model only the arm, as one solid, in the coordinate frame of `hinge.step`, at the stowed angle. Do not include springs, pins or the structure.

Deliver `/app/part.FCStd` containing the visible arm and `/app/part.py` containing the script that created it.
