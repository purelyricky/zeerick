# CAD playbook: how an experienced design engineer makes a task that spreads scores

## What the platform told us (our own results, full passes out of 5 runs)
| Task | Kimi | Opus | Why |
|---|---|---|---|
| Pulley keeper v1 | 5 | 5 | prompt listed the lip band, height and route angles the grader measured; `pulley.step` had no geometry |
| Pivot bolt v1 (cad-2) | 4 | 4 | one subtle judgement only (shoulder vs thickest stack, runout) |
| Pulley keeper, harder (cad-1) | **1** | 4 | real pulley solid; solver derives cable radius, tangent points, worst bellcrank position, guard extent |
| Linkage pivot bolt (cad-7) | **0** | 2 | coupled choices at both tolerance extremes: countersunk washer, washer count, castle nut and cotter, grip, thread end, cross-hole |

See EXAMPLES.md for cad-7's and cad-1's prompts and wrong answers.

## The method (do it in this order)
1. **Pick a seed** from SEEDS.md (or a failure you know). Requirement must be visible in **one saved static part**: sizes, clearances, engagement, contact, access, edge distance, keep-out. Not motion, friction, preload, material or process.
2. **Model the beliefs** (`references/beliefs.py`, then `zr beliefs <id>`; reference/METHOD.md §2): the true rules as checks, one wrong belief per intended mistake, valid variants, a design-space grid. Tune the data until each wrong design fails its own check clearly and every limit binds.
2b. **Write gold first, as a calculation**, at the top of `gold.py`: from the real inputs (loads, mating geometry, environment, the standard's tables) through the standard's procedure to the sizes. Print each intermediate. If you cannot write this chain in 20–60 lines, the idea is too thin or you do not know the standard well enough: take another seed.
3. **Mark the derived values.** Every number that comes out of the chain and that the grader checks goes into `meta/derived.json`. Want at least 3 that are independent (getting one right does not give another). Each gets its own check.
4. **Build the scene** in gold.py: mating parts (also exported to `task/` as STEP — real solids), and **zones built from the derived values**: keep-out solids (where no material may be: cable path, tool sweep, creepage path) and must-fill solids (where material must be: minimum lip, minimum edge distance, engagement length). Then checks are simple Boolean volumes and are fair to any valid shape.
5. **Write the prompt last**, as the ticket an engineer receives: the job, the mating parts by file name, the service facts (loads with units, environment, lead directions, installation), the standard and edition, the hand-in. Then delete every number that appears in `derived.json` — `zr check` will find any you missed.
6. **Write the wrong designs** by copying gold and changing one decision each: the obvious reading of the standard; the catalogue default; the nominal (not worst-case) tolerance end; the wrong one of two similar factors. Each must lose exactly its check.
7. **Fairness pass**: list 3 valid designs that differ from gold (other bought size, other hole clearance, other clocking, chamfers, fillets) and confirm each check accepts them by construction (zones, not exact sizes).

## Making it harder (in order of effect)
1. **Inputs, not results.** Give the pulley model, the cable spec, the lead directions — not the wrap angle or guard band. Give the load case — not the required engagement. This alone moved a 10/10 task toward the bar.
2. **Several independent judgements**, each with its own check: which failure mode governs; which end of a tolerance stack is worst for *this* feature; which condition of a clause applies (e.g. wrap > 90° needs an intermediate guard); which of two similar factors the standard uses.
3. **Two documents must be combined**: the standard plus a mating-part data sheet, or two clauses whose conditions interact.
4. **A real geometry interaction** the solver must read from the STEP (groove depth, flange diameter, boss position) rather than from text.
5. Never: hidden facts, unit traps, long lists of trivial requirements, or rules from a book the prompt does not name.

## Grader rules specific to CAD
- Checks = Boolean volumes against zones (`geom.keeps_out`, `geom.fills`), exact distances (`geom.clearance`), access (`geom.through_access`). Never sample points.
- A check that cannot measure (Boolean failure) fails that check only, with `not measured`.
- Any hole clearance, any clocking angle, any extra chamfer must pass unless the standard forbids it.
- `rules.json` carries the limits gold used, so a human can see them.

## Before you pack
- Handout STEP files: write with `shape.exportStep(path)`, then `freecadcmd references/step_readback.py` (solids and volume per file).
- Grader speed: cheap rejection (point probes, bounding boxes) before exact Booleans; a full grade under about 3 minutes.
- Let the grader search what the solver may choose (washer count, clearance class, clocking) and keep the best fit.
- `zr check <id>`: no FAIL. It checks giveaways, STEP solids, gold writes part/scene/rules, no exec of the answer, and that every check is failed by some wrong belief.
- Optional once: `zr rehearse <id>` if the FreeCAD image is on this machine. It costs no model tokens.
