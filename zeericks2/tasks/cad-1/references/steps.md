## Idea
Design a fixed pulley keeper from the installation inputs alone: the pulley model, the cable, the spindle and the routing points, one of which moves.

## Deciding clause
NASA-STD-5017B, revision B, 4.15.1 (p.44): "All pulleys shall use pulley guards that extend to the tangency points of the cable." The guidance under it warns that tangent points can change and that an unguarded tangent location may let the cable unseat. SKF Aerospace bearings catalogue (2022), p.432: "The pulley grooves are designed considering the external diameter of the cables."

## Requirements
| Work request | Check | Typical incorrect answer | Weight |
|---|---|---|---:|
| Guard reaches where the fairlead run leaves the pulley (192.86 deg) | `entry_cover` | half wrap assumed | 2 |
| Guard is continuous over the contact arc, gap off the flange under one cable diameter | `wrap_cover` | loose guard | 1 |
| Guard reaches the furthest point where the bellcrank run leaves, over all positions (-15.78 deg) | `exit_cover` | neutral position only | 2 |
| 0.25 mm to the cable in all three positions | `cable_clearance` | guard hugs the flange, or full ring | 2 |
| 0.25 mm to the pulley | `pulley_clearance` | arms on the flange face | 2 |
| Nothing inside the 5.2 mm spindle | `spindle_clearance` | solid centre | 1 |
| One solid carried on the spindle (bore up to 5.4 mm) | `mounted` | loose arch | 1 |

## Gold's numbers
Cable centreline radius = 12.0 (groove bottom) + 1.6 / 2 = 12.8 mm. Where a run to point P leaves: atan2(P) plus or minus acos(12.8 / |P|). Fairlead: 192.86 deg. Bellcrank: -5.51 deg neutral, +4.63 and -15.78 deg at the ends. Guard arc therefore -15.78 to 192.86 deg (reference -16.78 to 195.86). Flange radius 14.0, so the guard's inner radius is below 15.6 (gap under 1.6). With the run at +4.63 deg and the guard reaching -15.78 deg, the inner radius must be at least (12.8 + 0.8 + 0.25) / cos(20.41 deg) = 14.78 mm. Reference inner radius 15.15 mm.
