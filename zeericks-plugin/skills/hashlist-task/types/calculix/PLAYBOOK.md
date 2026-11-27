# CalculiX playbook

## The method
1. Seed from SEEDS.md: the analysis decision is the hard part (what to model, not how to click).
2. Geometry: a real part as STEP (build it with gmsh's OCC kernel or FreeCAD in `references/make_geometry.py`; export real solids). `zr check` counts solids.
3. Data sheets and an analysis guide (company-style: units, acceptance criterion, what to report). The guide must not prescribe the decision being tested (e.g. it says "assess the support as installed", not "model the bracket as a spring of k").
4. Gold (`references/gold.py`): meshes with gmsh, writes decks to `/app/fea/`, runs `ccx`, reads `.dat`, writes `/app/answer.txt`. Nothing typed in.
5. Hand calculation and a three-mesh study for each reference value (in steps.md). The accepted range in `plan.json` covers mesh and element choices a careful analyst could make, and excludes each naive.
6. Naives: the textbook idealisation (rigid support; static instead of dynamic; peak at the singular corner reported as the stress; coarse unconverged mesh); each lands outside its range.
7. Prompt: what the engineer must decide (release or not; size the part), the real inputs, the hand-in format.

## Making it harder
- **Support stiffness**: the bracket or bolted flange is not rigid; the first frequency or deflection changes by 20–50 % — and the data sheet gives the stiffness only indirectly (bolt size, plate thickness).
- **Singular vs real peak**: a sharp internal corner; the right answer reports the stress at a stated distance or uses the fillet in the STEP; the naive reports the growing mesh value.
- **Static vs dynamic**: a load with a frequency near the first mode; dynamic amplification must be found.
- **Convergence**: the result must be reported with a mesh study; the coarse-mesh answer is out of range.
- Two or three answered values, each tied to one decision, so scores spread.

## Grader rules
- Ranges in SI in `plan.json`; the solver may use any consistent units.
- `*_from_deck` stops typed answers; `decks_run` stops broken decks; keyword checks for set-up decisions only where the decision is visible as a keyword (`*FREQUENCY`, `*MODAL DYNAMIC`, `*SPRING`).
- Keep each deck under about 10 minutes on 2 cores; the grader re-runs up to `max_decks`.
