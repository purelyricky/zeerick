We need a fixed keeper (pulley guard) for a flight-control cable pulley. One run of the cable goes to a bellcrank, so it swings as the controls move. Design the keeper to NASA-STD-5017B Design and Development Requirements for Mechanisms (revision B).

The installation data is in `/app/data/task/`: `pulley.step`, `cable.txt` and `interface.txt`.

The keeper:
- is one solid part, carried on the spindle;
- has a continuous guard (not separate pins) around the outside of the pulley, closing the mouth of the groove across its full width;
- does not let the cable, even when slack, pass between the guard and the pulley flanges;
- keeps the stated minimum clearance to the pulley and to the cable in every control position.

Deliver `/app/part.FCStd` containing the visible keeper solid and `/app/part.py` containing the script that created it. Work in the coordinate frame of `pulley.step`. Do not include the pulley or cable in the answer.
