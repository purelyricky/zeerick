# Brief: CAD task for the FreeCAD CLI environment

Summarised from the platform's CAD brief (read 2026-11-25 and 2026-11-26). The operator confirms it is unchanged before each batch.

## What you are asked to make
A mechanical design task. The solver gets a prompt and handouts and must design one part in FreeCAD. Your grader measures the saved part.

## Hand-in the solver produces
- `/app/part.FCStd`: visible solids, in the handout coordinates. This is graded.
- `/app/part.py`: the script that built it. A second answer file, not graded. Your grader must never execute it.

## Handouts
STEP files plus text. PNG or JPEG only for a curve or a figure, with its numbers also given as text. No PDF. Files sit directly in `task/`, never in sub-folders.

## The grader build
`gold.py` builds the part, the scene and `rules.json` inside the grader image, with no handouts.

## What the task must turn on
- The deciding fact is an unstated step in a **named standard's** design procedure. Name the standard and its revision in the prompt. Never name the clause or requirement number, and never hint at it.
- Every scored number comes from the brief, a handout or the named standard. Every measured check has an explicit allowance (for example 0.01 mm on a tabulated size). A size the designer is free to choose is never checked against yours.
- Measure solids with Boolean volumes and minimum distances over the whole region. Sample points let gaps and intrusions through.
- A different valid design (another bought size, another fixing) must pass.
- At least two wrong answers: `naive_a` is the obvious design that misses the deciding clause; `naive_b` is a likely shortcut.

## Common reasons for rejection
- (a) A handout states the deciding rule or gives a ready value.
- (b) The trap is on the bought part's data sheet or in every catalogue.
- (c) The standard's formulas arrive rearranged, with the hard clauses marked not applicable.
- (d) The interface sheet fixes every size and leaves one choice.

Also rejected: a variant of an accepted example (a rotary O-ring not stretched onto a shaft; seal cross-section limited by surface speed; locking elements in series losing capacity; a spring that buckles at full lift needing a guide), a drawing transcription, a textbook example, a public CAD model, or a task that is hard only because it is long.

## `references/steps.md` has four parts
1. **Idea**: one sentence.
2. **Deciding clause**: standard and clause number, plus a second source showing engineers apply it without being told.
3. **Requirements**: a table of the brief sentence, the check, the wrong design that breaks it, and its score.
4. **Gold's margins**: the margin for each check.

## Acceptance on the platform
Kimi K3.1 Pro passes every check in at most 2 of 5 runs, at least one run overall passes fully, Verify says SOUND. A task that models fail only for a missing fact, a hidden limit or a faulty check is sent back.

## Failure categories `report.py` may write
`wrong_answer`, `no_answer_file` (no file), `build_failed` (the file cannot be opened), `tests_failed`, `not_measured`, `tampering`, `budget_breach`. A full grade takes under 15 minutes.
