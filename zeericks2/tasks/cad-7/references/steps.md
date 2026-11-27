## Idea
Design a stock-blank pivot bolt and its hardware build-up so that one design works over the whole joint tolerance, with the nut mechanically locked and nothing fouling.

## Deciding clause
NASA-STD-5020B, revision B, 4.7.5 (p.42): bolt grip and the number and type of washers keep internal threads off the incomplete runout threads. Also used: 4.7.3 (p.41) countersunk washer or chamfer for the head fillet; 4.7.4 and Figure 2 (pp.41-42) two pitches of lead past the nut; 4.6.2 (p.38) mechanical locking for a bolt that serves as an axis of rotation. NASA RP-1228 p.26 describes the same grip-and-washer practice.

## Requirements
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

## Gold's numbers
Joint 17.4 to 18.6. Three 1.2 washers: nut face no nearer than 21.0, so the body ends between 18.6 and 19.0 (two pitches of runout). Nut outer face at most 29.7, so the end is at least 31.7; structure at 32.5 less 0.5 gives at most 32.0. Four washers would need 32.9. Cotter axis: slot floor at the thickest joint plus 1.0 = 27.1; nut face at the thinnest joint less 1.0 = 27.5. Countersunk washer under the head: head face at z = -2.0. Reference: shoulder 18.8, end 31.85, cotter 27.3.
