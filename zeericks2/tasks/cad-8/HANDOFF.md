# Hinge spring arm handoff

The solver reads the fixed structure from hinge.step and chooses the spring pin position on a flat arm. Torque factors come from the standard by data source. Weak springs size the margins, strong springs size the stop load, and the arm and spring lines are checked over the travel.

## Number dependency map
| Numbers | Appear in | Source |
|---|---|---|
| shaft, collars, anchor (-80, 30), equipment box | hinge.step, grader, scripts | designed structure |
| springs, stop rating, plate, clearances | hinge_notes.txt, grader | designed data |
| resisting and disturbing torques | torque_data.txt, grader | designed data |
| safety factors 3.0, 2.0, 1.35 | standard only | NASA-STD-5017B Table 1 p.21 |

## Edits
Any change to a number needs the feasible region recomputed and the rehearsal again.

## Unverified
No online model run. All hinge, spring and torque data are invented. Spring hooks, spring mass, gravity and dynamic torque margin are not modelled. The one-spring-out case of Table 1 is not asked for: with these numbers it does not limit the design. No engineer has reviewed it.
