# CAD tasks that met the platform's difficulty bar

Our own AI-authored tasks (27 November 2026), shown so you can see the level and the shape. Do not reuse their ideas (both are in the ledger). Loads, hardware sizes and strengths in them are invented and unreviewed.

| Task | Kimi full passes | Opus full passes | Checks (weights) |
|---|---|---|---|
| cad-7 linkage pivot bolt | 0 of 5 (0.64 every run) | 2 of 5 | 8 checks, 14 points |
| cad-1 pulley keeper, harder | 1 of 5 | 4 of 5 | 11 points |
| for contrast: pulley keeper v1 | 5 of 5 | 5 of 5 | prompt printed every graded value |

What they share: several coupled decisions, each with a plausible wrong reading that still yields a clean, self-consistent part; inputs given as an engineer gets them (STEP solids, hardware sheet, joint notes), never the derived values; one wrong answer per decision.

## cad-7: prompt (verbatim)

> We need the drawing model of the pivot bolt for a control-linkage joint. The bolt is machined from our stock blank and fitted with stock hardware. Design it to NASA-STD-5020B Requirements for Threaded Fastening Systems in Spaceflight Hardware (revision B).
> 
> The data is in `/app/data/task/`: `joint.step`, `joint_notes.txt` and `hardware.txt`. Choose the hardware build-up and machine the bolt to suit it. One bolt design and one build-up must work for every joint within the manufacturing tolerances.
> 
> Model only the bolt, as one solid, in the coordinate frame of `joint.step`, head on the near-ear side, seated as it sits when installed with the hardware you chose. Include the under-head fillet, the body, the threaded end as a plain cylinder, and any cross hole. Do not include washers, nut, pin or the joint.
> 
> Deliver `/app/part.FCStd` containing the visible bolt and `/app/part.py` containing the script that created it.

Handouts: `joint.step` (real solids), `joint_notes.txt` (ear thicknesses with tolerances, fixed structure position), `hardware.txt` (stock blank, washers, nuts, cotter data).

Wrong answers (first lines):
- Mistake: Seats the head on the near ear with no countersunk washer, so the fillet fouls the bore edge.
- Mistake: Sizes grip, length and cotter from the nominal joint with two washers.
- Mistake: Runs the full body long, leaving no room for the incomplete runout threads.
- Mistake: Ends the bolt with the nut barely covered, forgetting the incomplete lead threads.
- Mistake: Adds generous length and runs into the fixed structure.
- Mistake: Places the cotter from the nominal joint at the slot floor.
- Mistake: Relies on a self-locking nut and drills no cotter passage.
- Mistake: Draws a sharp under-head corner and omits the blank's fillet.

## cad-7: steps note (verbatim)

#### Idea
Design a stock-blank pivot bolt and its hardware build-up so that one design works over the whole joint tolerance, with the nut mechanically locked and nothing fouling.

#### Deciding clause
NASA-STD-5020B, revision B, 4.7.5 (p.42): bolt grip and the number and type of washers keep internal threads off the incomplete runout threads. Also used: 4.7.3 (p.41) countersunk washer or chamfer for the head fillet; 4.7.4 and Figure 2 (pp.41-42) two pitches of lead past the nut; 4.6.2 (p.38) mechanical locking for a bolt that serves as an axis of rotation. NASA RP-1228 p.26 describes the same grip-and-washer practice.

#### Requirements
| Check | Weight | Typical incorrect answer |
|---|---:|---|
| `single_solid`: The answer is one valid bolt that passes through the joint. | 1 | Solver forgets the bolt, or splits it |
| `head_seat`: The head seats where the under-head hardware the joint needs puts it. | 2 | no countersunk washer |
| `head_fillet`: The blank's under-head fillet is modelled. | 1 | sharp corner |
| `body_grip`: The full-diameter body runs through the thickest joint. | 2 | nominal grip |
| `runout_clear`: The nut cannot reach the incomplete runout threads at the thinnest joint. | 2 | body too long |
| `thread_length`: Complete threads fill the nut and the end projects far enough at the thickest joint. | 2 | lead threads forgotten |
| `tip_clearance`: The end keeps its clearance to the fixed structure. | 1 | excess length |
| `pin_lock`: The cotter passage lets the pin sit in the nut slot at every joint thickness. | 3 | nominal cotter position, or friction lock only |

#### Gold's numbers
Joint 17.4 to 18.6. Three 1.2 washers: nut face no nearer than 21.0, so the body ends between 18.6 and 19.0 (two pitches of runout). Nut outer face at most 29.7, so the end is at least 31.7; structure at 32.5 less 0.5 gives at most 32.0. Four washers would need 32.9. Cotter axis: slot floor at the thickest joint plus 1.0 = 27.1; nut face at the thinnest joint less 1.0 = 27.5. Countersunk washer under the head: head face at z = -2.0. Reference: shoulder 18.8, end 31.85, cotter 27.3.

## cad-1: prompt (verbatim)

> We need a fixed keeper (pulley guard) for a flight-control cable pulley. One run of the cable goes to a bellcrank, so it swings as the controls move. Design the keeper to NASA-STD-5017B Design and Development Requirements for Mechanisms (revision B).
> 
> The installation data is in `/app/data/task/`: `pulley.step`, `cable.txt` and `interface.txt`.
> 
> The keeper:
> - is one solid part, carried on the spindle;
> - has a continuous guard (not separate pins) around the outside of the pulley, closing the mouth of the groove across its full width;
> - does not let the cable, even when slack, pass between the guard and the pulley flanges;
> - keeps the stated minimum clearance to the pulley and to the cable in every control position.
> 
> Deliver `/app/part.FCStd` containing the visible keeper solid and `/app/part.py` containing the script that created it. Work in the coordinate frame of `pulley.step`. Do not include the pulley or cable in the answer.

Wrong answers (first lines):
- Mistake: sizes the guard for the neutral bellcrank position only.
- Mistake: assumes a half wrap (0 to 180 degrees) instead of finding where each run leaves.
- Mistake: hugs the flange at running clearance, so a swung run strikes the guard.
- Mistake: guards far past where the runs leave (near full ring), so the guard crosses a run.
- Mistake: leaves a gap at the flange wider than the cable.
- Mistake: sets the collar and support arms 0.1 mm above the rotating flange face, fouling the pulley.
