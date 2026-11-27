# Pivot bolt delivery

The static bolt must carry a moving linkage's limit shear without friction credit. Correctly sizing the shank is only the first decision: the tolerance stack fixes how much full-diameter grip must be retained, while the allowed washer count controls how far the incomplete runout can extend. A worst-case nut then fixes thread lead protrusion and the earliest possible cotter passage. This is not just a mechanical-lock test.

## Dependency map

| Numbers / whereabouts | Source and consequence |
|---|---|
| 9000 N total, two shear planes, FSu 1.5, FF 1.2, 240 N/mm² | `inventory.txt`; §4.4.6 p.34 disallows friction credit; §4.4.1 Eq.12/14 p.28–29 converts to 8100 N ultimate per plane, min radius 3.278 mm. `grade.py` tests a 3.277 mm core (0.001 mm numerical allowance) and exact stock pair at both tolerance-bounded planes. `steps.md` and design scripts explain stock selection. |
| M6/M8/M9, 10 mm bore, reduced 5/6.5/7.5 mm, p=1 mm | `inventory.txt` and revised `linkage.step`; reflected in design scripts, bore-clear and reduced-thread envelope checks. All stock material uses the same shear allowable so material identity cannot affect the geometry-only grade. |
| thicknesses 5±0.2, 11±0.2, 5±0.2; joint min/max 20.4/21.6 mm | `inventory.txt`; joint/plane positions and minimum bearing grip in `grade.py`, head at z=0, gold grip end 22, alternate 22.15, gold scene nominal 0–21. |
| 2 mm washers (max two), 5 mm nut | `inventory.txt`; two washers give earliest nut start 24.4, latest end 30.6; guard regions in grader and annotated in steps. Exactly two washers must accommodate every stack thickness; the static bolt represents neither washer nor nut. |
| 2 pitches of runout; tip ≥2 pitches beyond nut | NASA-STD-5020B pp.41–42 Figure 2 and §§4.7.4–4.7.5; `task.json`, `grade.py`, `steps.md`. Earliest shoulder end 22.4, minimum free end 32.6; gold tip 35.5, alternate 36.1. CAD cylinders abstract the thread form; verify thread integrity separately. |
| 2 mm split cotter; z envelope −5..38 | `inventory.txt`; passage nominal radius 1, grader Boolean probe radius 0.99, gold hole radius 1.09 at z=33, alternate hole at z=33.6. NASA-STD-5020B §4.6.2 p.38 requires mechanical lock of a rotating bolt. |
| Static-test allowances (0.02 mm bore radial, 0.002 mm grip radial, 0.02 mm thread radial, 0.001 mm shear radius, nominal 1.000 mm pin radius, 0.01 mm envelope axial, 0.02 mm³ Boolean) | Numerical tolerance only, never a new structural requirement; in grader and steps. The paired stock profiles are checked over the full grip and nut region; 11 mm diameter × 2 mm continuous head land is specified in the handout and checked by Boolean volume. The cotter and prevailing-torque nut are both mandatory; two washers must fit all thickness extremes. |

Safe edits: prose, labels and CAD color. Recheck after edits to the stock diameter/allowable, step bore, tolerances, washer/nut inventory, factors, pin stock, contact radii, coordinates, Boolean allowances or standard edition. Unverified by the bolt alone: installed washer count, physical material certification, real thread lead/runout manufacturing tolerances, thread strength, head torque, pin installation, and free running motion. This static geometric assessment must be accompanied by assembly qualification.
