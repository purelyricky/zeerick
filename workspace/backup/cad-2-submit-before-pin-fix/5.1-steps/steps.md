## Idea
Replaceable rotating-linkage pivot: design the bolt through a dependent chain: ultimate shear under the program factors selects an adequate bearing shank; the tolerance stack selects the grip and one fixed number of washers for the entire tolerance range; the washer/nut stack determines the thread-runout clearance and the outboard complete-thread length; those decisions leave a usable region for the transverse cotter.

## Deciding clause
NASA-STD-5020B rev. B §4.4.6 [TFSR 13] prohibits friction credit at ultimate load; §4.4.1 [TFSR 8] requires limit load × ultimate factor × fitting factor. Equation 12 (p.28) gives the full-body shear area and Eq.14 (p.29) divides by the factored limit shear per plane. §§4.7.4–4.7.5 and Figure 2 (pp.41–42) require full engagement past incomplete lead and no nut contact with incomplete runout; §4.6.2 [TFSR 17] (p.38) requires mechanical locking of a bolt rotating in operation. NASA RP-1228 p.26 corroborates the separate grip-and-washer practice, not the no-friction rule: “Standard design practice is to choose a grip length such that the threads are never in bearing (shear), Where an exact grip length is not available, the thickness of the washers used under the nut or bolthead can be varied enough to allow proper grip.”

## Requirements
| Check | Physical/geometric claim |
|---|---|
| single_bolt | Exactly one valid visible bolt solid. |
| head_capture | An unobstructed head captures the near ear outside its bore and the bolt stays inside the available axial envelope. |
| bore_clear | No bolt material intersects the entire swept 10 mm through-bore clearance envelope of the joint; a continuous centered shaft exists. |
| shear_capacity | Continuous material survives around both complete shear-plane tolerance bands at the required minimum radius obtained from the factored 4500 N per-plane limit load and the stock's 240 N/mm² allowable. |
| grip_stack | A listed, paired full-size bearing shank and nominal thread envelope span the nut interval, while the full-size shank spans the greatest possible 21.6 mm joint thickness rather than just nominal 21 mm. |
| runout_clear | Full-diameter shoulder ends early enough that two pitches of incomplete runout cannot contact the nut at its nearest location when using no more than two available washers. |
| nut_threads | A reduced, centered nominal thread envelope runs the entire possible nut interval and the free tip extends beyond its farthest face to accommodate the incomplete thread lead. |
| pin_passage | A full-size transverse cotter passage clears the farthest nut face, with surrounding tail metal retained. |

The bolt-only static solid cannot establish material certification, actual number of washers installed, nut locking torque, real thread stress, cotter bend, or functional free rotation. Inspect these during assembly qualification; a single fixed two-washer count must accommodate all tolerance extremes.

## Gold's margins
Limit per plane = 9000/2 = 4500 N; ultimate required = 4500×1.5×1.2 = 8100 N. Full M6 shear area 28.27 mm²×240 = 6786 N fails; M8 area 50.27 mm²×240 = 12064 N passes. The acceptance core radius 3.277 mm (0.001 mm modeling allowance) corresponds to the exact required radius sqrt(8100/(π×240)) ≈ 3.278 mm; the full specified stock diameter 8 mm is checked separately. Grip at z=22 mm, between largest joint end 21.6 and earliest permissible shoulder z=24.4−2×1=22.4 (two 2 mm washers, minimum joint end 20.4). At maximum thickness nut ends at 21.6+4+5=30.6; complete lead calls for tip ≥32.6; gold tip is 35.5. Gold hole radius 1.09 mm at z=33, retaining 1.91 mm axial separation from the latest nut face before its 0.99 mm clearance-cylinder radius. M9 alternative uses a 9 mm bearing diameter and 7.5 mm nominal threaded end, different grip and tip. Geometric modeling allowances: bore +0.02 mm radial; grip core −0.25 mm radial from stock M8; thread outer +0.02 mm radial from M9; pin void nominal 1.000 mm radius from nominal pin; Boolean volume 0.02 mm³; axial envelope 0.01 mm.
