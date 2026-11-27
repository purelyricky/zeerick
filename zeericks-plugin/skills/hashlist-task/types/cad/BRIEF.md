# CAD part to an engineering standard (FreeCAD) — the brief and the box

Condensed from the platform brief and the CAD draft, read 25–27 November 2026. $300. Pass bar: Kimi passes fully in at most 2 of 5 runs; at least one run passes; Verify SOUND. Models run: Kimi, Opus.

## The job
The solver designs one part to a named standard and saves it in FreeCAD. Your grader measures the saved part like a drawing checker.

## Hand-in the solver makes
- `/app/part.FCStd` — visible solids, in the handout coordinates. Graded.
- `/app/part.py` — the script that built it. Not graded. Your grader must never run it.
Set both on screen 5.2 and delete `/app/answer.txt`.

## Handouts (`task/`, seen at `/app/data/task/`)
STEP files (real solids) and text. PNG or JPEG only for a curve or figure, with its numbers also as text. No PDF. Flat: no sub-folders.

## The box (locked)
- Image `ghcr.io/talentrator/dop-desktop@sha256:1ca6b6a0ec50bcb9bde404ada88895c3e75a7e8d56bdeed0ccd21be8a9d3674c`: Debian 12, FreeCAD 1.1.4 as `freecadcmd`, `python3` 3.11.
- `python3` cannot `import FreeCAD`; a script re-runs itself under `freecadcmd` (the kit's `gold.py` does).
- `freecadcmd` does not run your script as `__main__` and does not pass arguments reliably: use environment variables.
- 2 CPU, 4 GiB, 8 GiB disk, 200 steps, 30 min working time, 30 min grader, internet off.

## How the grader is built (confirmed by Verify on the platform)
`verifier/` → `/tests/`; `references/gold.py` → `/tests/gold.py`; then `python3 /tests/gold.py` runs **with no handouts** and must write `/app/part.FCStd`, `/app/scene.FCStd`, `/app/rules.json`; they move to `/tests/hidden/` as `truth.FCStd`, `scene.FCStd`, `rules.json`. Grading: the answer at `/app/part.FCStd`, `python3 /tests/report.py` writes `/out/reward.json`.
So gold.py builds every shape (including the mating parts and zones in the scene) from numbers in the file.

## What the task must turn on (brief)
- The deciding fact is an unstated step in a **named standard's** design procedure. Name the standard and its edition in the prompt; never the clause; never hint at it.
- Every scored number comes from the prompt, a handout or the named standard. A size the designer may choose freely is never checked against yours.
- Measure whole regions (Boolean volumes, exact distances), not sample points.
- Another valid design (another bought size, fixing, clearance, clocking) passes.
- At least two wrong designs: the obvious design that misses the deciding step; a likely shortcut.

## Rejected (platform)
(a) a handout states the deciding rule or a ready value; (b) the trap is on the bought part's data sheet or in every catalogue; (c) the standard's formulas arrive rearranged with the hard clauses marked not applicable; (d) the interface sheet fixes every size and leaves one choice. Also: a variant of an accepted example, a drawing transcription, a textbook example, a public CAD model, a task hard only because it is long.

**Accepted examples — never reuse or vary:** a rotary O-ring not stretched onto a shaft; seal cross-section limited by surface speed; locking elements in series losing capacity; a compression spring that buckles at full lift needing a guide.

## `references/steps.md`: four parts
Idea (one sentence) · Deciding clause (standard, clause, quote, and a second source showing engineers apply it unprompted) · Requirements table (brief sentence, check, wrong design that breaks it) · Margins (gold's margin per check).

## Failure categories
`wrong_answer`, `no_answer_file`, `build_failed`, `tests_failed`, `not_measured`, `tampering`, `budget_breach`.
