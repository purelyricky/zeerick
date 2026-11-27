# Cable keeper handoff (harder version)

The solver gets the pulley solid, the cable diameter, the spindle and the routing points. It must derive the cable radius from the groove, find where each straight run leaves the pulley, take the furthest point over the bellcrank positions, and pick a guard radius that is under one cable diameter off the flange yet clear of the swung run.

## Number dependency map
| Numbers | Appear in | Source |
|---|---|---|
| groove bottom 12.0, flange 14.0, mouth 1.8, flange width 3.0, hub 4.5 x 5.0, bore 5.2 | pulley.step, grader, scripts | designed fixture |
| cable 1.6 | cable.txt, grader, scripts | designed installation data |
| spindle 5.2, bore up to 5.4, clearance 0.25, routing points | interface.txt, grader, scripts | designed installation data |
| guard to tangency points | standard named in the prompt | NASA-STD-5017B rev B p.44 4.15.1 |
| 192.86 / -15.78 deg, inner radius 14.78 to 15.59 | steps.md, grader (computed) | derived |

## Edits
Wording may change if every graded obligation stays stated. Any change to a number, the pulley or a check needs the rehearsal again.

## Unverified
No online model run: difficulty is not measured. Coverage is sampled each degree at five heights, so slits narrower than that are not seen. The cable-escape criterion (gap under one diameter) is engineering reasoning stated in the prompt, not a clause of the standard. No engineer has reviewed it; no stress analysis.
