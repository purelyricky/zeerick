## Idea
Design a one-piece pivot bolt accommodating positive mechanical locking when the installed pivot rotates in service, with only the bolt submitted.

## Deciding clause
NASA-STD-5020B revision B §4.6.2 [TFSR 17]: “A mechanical locking feature shall be used on any bolt subject to rotation in operation.” Roloff/Matek 22nd ed. p.351 §9.5 illustrates a headed threaded pivot pin secured by a castellated nut and cotter on a cableway wheel. A head hole wired to a fixed structure is not a permitted alternative in this arrangement: the NASA clause advises wiring nut and bolt exclusively to each other, not to a structural member.

## Requirements
| Check | Geometrically measurable claim |
|---|---|
| single_bolt | One valid visible solid forms the bolt. |
| head_capture | Head bearing material contacts the entry ear outside its bore within z=-5..35; no minimum thickness. |
| bearing_fit | The shank clears the complete 8 mm bore region (z=0..21), with a connected central core. |
| nut_seat | A nominal 6.5 mm threaded end supports the installed nut through z=23..28 and projects beyond it. |
| pin_passage | A passage admitting the nominal 2 mm pin exists at any accessible location beyond the nut and inside the envelope. |

Functional retention, thread integrity, nut installation and rotation under load are *assembly requirements*, not static scored checks. This geometry-only check suite recognizes an accessible transverse cotter passage; assembled safety-wire configurations cannot be established by looking at the bolt alone and require separate qualification.

## Gold's margins
Head radius 6 mm from z=-3.5 to 0; shank radius 3.9 mm to z=23; reduced end radius 3.25 mm to z=34; cross drill radius 1.12 mm at z=30.5. The alternative uses a 0.8 mm thick head radius 5, shank radius 3.8, end z=31.5 and pin z=29.8. Hole search covers z=29..35 at arbitrary heights (0.25 mm search grid plus edge extrema) and varied azimuth; the handout sets 8 mm bores, z=21..23 washer, z=23..28 nut and 2 mm pin stock.
