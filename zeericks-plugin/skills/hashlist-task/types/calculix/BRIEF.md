# Simulation with CalculiX — the brief and the box

Condensed from the platform brief (read 27 November 2026). No draft opened. $300. Pass bar: Kimi passes fully in at most 2 of 5; some run passes; Verify SOUND. Models: Kimi, Opus, Qwen.

## The job
The model checks or sizes a real part by finite-element analysis, the way a structural or thermal analyst would before a design is released. A grader you write **re-runs the model's own analysis** and checks it: the set-up and the results.

## The box
Debian with CalculiX 2.23 (`ccx`, `cgx`), Gmsh 4.15.2 (command line and Python API), Python with numpy, scipy, meshio and matplotlib; internet off; 150 steps. Handouts under `/app/data/task/`: the geometry as STEP, data sheets, and an analysis guide written for the task. A picture only for what text cannot carry, with its numbers as text. No PDF.

## What the model hands in
- `/app/answer.txt`: one labelled line per result the prompt asks for (`label = value unit`).
- The input decks under `/app/fea/`. Add `/app/fea/` as a second answer path on screen 5.2.
- A folder over 50 MB is not sent: ask for decks and small result files only; results the grader needs it regenerates.

## Grading (brief)
- Re-run the model's decks; check set-up decisions and results; read answers loosely.
- Any consistent units, any reasonable element type, any converged mesh passes.
- Every reference value needs a hand calculation and a three-mesh convergence study in `steps.md`.

## CalculiX traps worth knowing (for gold, and as task ground)
- `*BASE MOTION` gives wrong results with masses tied through MPCs.
- `*DLOAD, GRAV` does not load `*MASS` elements in steady-state dynamics.
- Linear tetrahedra (C3D4) are far too stiff in bending; quadratic (C3D10) or C3D8I/C3D20R behave.
- Stress at a re-entrant corner or a point constraint does not converge: a singularity, not a peak stress.

## The kit grader (`verifier/report.py`, tested with ccx 2.21 on a cantilever)
Per answered value: in the reference range (SI after unit conversion), and produced by the model's own deck (`*_from_deck`: the deck's raw result times some unit factor equals the answer — a typed-in number fails). Plus `decks_run` and keyword set-up checks (`*FREQUENCY` present, `*DYNAMIC` absent...). Readers: max displacement, max von Mises, total reaction, first frequency — add more in `ccxlib.py` when a task needs them. Ask in the prompt for the `*NODE PRINT` / `*EL PRINT` output the readers use (U, RF, S), or the check cannot read the deck.
