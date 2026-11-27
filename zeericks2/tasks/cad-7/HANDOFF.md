# Pivot bolt handoff

A new task grown from the earlier flight-link pivot bolt. The solver gets the joint model, tolerances, a stock blank and loose hardware, and must decide the hardware (countersunk washer, washer count, which nut) and then machine one bolt whose shoulder, end and cross hole work at every joint thickness. The three axial windows are 0.4, 0.3 and 0.4 mm wide.

## Number dependency map
| Numbers | Appear in | Source |
|---|---|---|
| members 4/10/4 and tolerances, structure at 32.5, bore 8.1 | joint.step, joint_notes.txt, grader, scripts | designed joint |
| blank, washers, nuts, slot 3.6, cotter 2.0 | hardware.txt, grader, scripts | designed hardware, not a catalogue |
| 2 pitches runout and lead | standard only | NASA-STD-5020B Figure 2, pp.41-42 |
| windows 18.6-19.0, 31.7-32.0, 27.1-27.5 | steps.md, scripts, grader (computed) | derived |

## Edits
Wording may change if every graded obligation stays stated. Any change to a number or check needs the rehearsal again.

## Unverified
No online model run. Hardware dimensions are invented for the task. No engineer has reviewed it. Strength is not graded: the blank has one size. Figure 2 also shows a shear-joint allowance for threads near the last member; the notes override it by requiring full body through all three members.
