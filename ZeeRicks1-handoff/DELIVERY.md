# Delivery and acceptance

**Nothing leaves ZeeRicks1 that it has not run.** Every file in a package has been executed in the platform's own environment, the way the platform will execute it. A model reading a file and judging it correct does not count. What cannot be run is listed as NOT RUN with the reason, and the package is not called complete.

## What is handed over
`submit/<type>-<number>-<date>-<time>/` holds only what is uploaded or pasted, one folder per builder screen, plus `READ-ME-DO-NOT-UPLOAD.txt`: what to put where, with the AI-authored label. Export refuses an uploaded file that mentions ZeeRicks, its tooling or a file that is not uploaded. The studio's record (`form.json`, `CHECK.md`, `HANDOFF.md`, evidence, manifest) stays in `workspace/work/<task>/record/`.

Export is refused if a required field is empty, a placeholder survives, or a `proof` is missing. `form.json` holds every field below: a value or file, or `"not used"` with a reason.

| Screen | Field | Outputs | Proven by |
|---|---|---|---|
| 3.1 | Task files (`task/`, seen as `/app/data/task/`; non-text also `/app/files/`) | handouts or starter project, evidence | listed from inside the container; flat, never nested; every named file exists |
| 3.1 | `hooks/setup.sh` (optional) | script or "not used" | run as root in the workdir before anything else; exit 0 |
| 3.1 | `hooks/teardown.sh` (optional) | script or "not used" | run after gold and after each wrong; exit 0 |
| 4.1 | Task title | one line | present |
| 4.2 | `agent/CONTEXT.md` (optional) | file or "not used" | leak scan |
| 4.3 | `agent/PROMPT.md` | file | leak scan; every path it names exists; every output it asks for is an answer path |
| 5.1 | `references/steps.md` (four-part note) and `references/steps-5.1.txt` (one step per line, at most 20) | files | line count; step names match check names |
| 5.2 | Answer paths (replace `/app/answer.txt`; a folder ends in `/` and goes without build output) | list | after gold runs, every path exists |
| 5.2 | `references/gold.py` (type txt, md or py) | script | executed in a fresh container; scores 1.00, or builds (firmware) |
| 5.3 | `references/naive_a.py`, `naive_b.py`, ... (.py or .txt) | one mistake each, first line naming it | executed the same way; fails exactly its named checks |
| 5.4 | `verifier/` files; `report.py` writes `/out/reward.json` | files | executed on gold, each wrong, missing and broken answers |
| 5.4 | Scored steps (optional): statement, "a check in your report" or "the judge reads it", mistakes that get it wrong | list or "not used" | each named check exists in `reward.json` |

Hooks, as the screen describes them: both hidden from the model, run as root in the workdir, applied to gold and every wrong. A failing setup stops the run as an error; a failing teardown scores 0. Files setup makes under the workdir belong to the model's user.

Defaults that must not survive: the answer `/app/answer.txt`, an empty `naive_a`, and placeholder text in any field.

## The rehearsal
CAD starts with the platform's own verifier build, line for line (`tasks/cad-freecad/platform.md`): `gold.py` with no handouts must write `part.FCStd`, `scene.FCStd` and `rules.json`. Grading then runs from the built `/tests/`.

1. The image by the digest the task's own build screen shows. A different local digest fails.
2. The image's smoke test where it has one.
3. Fresh container, `--network none`, the task's CPU and memory, the platform's paths. No `ZR_*` variable.
4. setup.sh, gold.py, teardown.sh. Collect the answer paths.
5. Grade in a second fresh container that never saw the first.
6. Repeat for each wrong, a different valid design, a missing answer, an unopenable one and a faked one.
7. Grade gold again: identical result.
8. `evidence/rehearsal.log` records every command, exit code, digest and time.

Export is refused unless the rehearsal passed on the exact bytes being exported (hashes compared). A tasker's edit invalidates it; `task check` reruns it.

| | CAD | Firmware |
|---|---|---|
| Build starter, gold and wrongs | yes, FreeCAD image | yes, with the board's own build command |
| Grade them | yes | on saved or hand-written transcripts only; the bench's input to `report.py` is assumed (GRADER-FORMAT.md) |
| Behaviour on hardware | not applicable | **no**, unless the board is on the desk |
| Platform Verify and models | no, the team does this | same |

Firmware rehearsal: each reference script makes the hand-in folder, the box's build command builds it, and `report.py` grades serial transcripts written by the tasker (synthetic) placed at `/app/serial.log` (assumed). A smoke test that passed is recorded per image digest; the PSoC 6 image's fails intermittently on identical input and gets up to three tries.

Prerequisites (`make` refuses without them): Docker; the type's image at the right digest; its smoke test; a model; for CAD also Python, `uv`, the library with its page check, and a design standard. Never pull an image or download anything without asking the operator: name it and its size.

## Block or warn
A **blocking** check exists only if the platform or its brief asks for it, or without it the upload cannot run, or a number would be invented. Anything else is a warning that is reported and never drops a case. Kept as blocking: the number-in-source rule for standard values, the static code screen, archive screening, fixture-run safety.

## Acceptance: all six types
1. Public files carry every obligation, with numbers and units. Nothing states the fix.
2. The correct answer scores 1.00; each wrong answer scores below 1.00 and fails only its named checks.
3. The uploaded scripts run **as uploaded**, with no harness variables, from the platform's paths.
4. `report.py` writes `/out/reward.json`. Failure categories: `wrong_answer`, `no_answer_file`, `build_failed`, `tests_failed`, `not_measured`, `tampering`, `budget_breach` (CAD brief; the key name `failure_category` comes from the generic author guide). Anything else is recorded as a harness error with no score.
5. A full grade takes under 15 minutes.
6. Handouts sit directly in `task/`, never nested.
7. `references/steps.md` is complete. Screen 5.2 names the real answer paths.

## Acceptance: CAD (FreeCAD)
- Hand-in `/app/part.FCStd` (visible solids, handout coordinates); `/app/part.py` as a second answer, not graded.
- Handouts: STEP plus text. PNG or JPEG only for a curve or figure, numbers also as text. No PDF.
- At least two wrongs: `naive_a` (obvious design, misses the deciding clause) and `naive_b` (likely shortcut).
- A different valid design (other bought size, other fixing) is not failed.
- Every scored number from brief, handout or named standard; allowances; no designer-free size checked against gold.
- `steps.md`: Idea; Deciding clause (standard and clause number, plus a second source showing engineers apply it unprompted); Requirements table with scores; Gold's margins.
- The deciding fact is an unstated step in the **standard's** design procedure. Name the standard, not the clause.
- Not too easy. The brief's four causes from rejected hand-ins: (a) a handout states the deciding rule or gives a ready value; (b) the trap is on the bought part's data sheet or in every catalogue; (c) the standard's formulas arrive rearranged with hard clauses marked not applicable; (d) the interface sheet fixes every size and leaves one choice.
- Not a variant of the four accepted examples (a rotary O-ring not stretched onto a shaft, seal cross-section limited by surface speed, locking elements in series losing capacity, a spring that buckles at full lift needing a guide), a drawing transcription, textbook example, public CAD model, or merely long.
- Every measured check has an explicit allowance.
- Platform acceptance: Kimi K3.1 Pro full pass at most 2 of 5; at least one full pass overall; Verify SOUND. A task that models fail only for a missing fact, a hidden limit or a faulty check is sent back once, with 14 days to fix.

## Acceptance: firmware (all five)
- Hand-in is a folder: sketch (Nano Matter, UNO Q), ModusToolbox project (PSoC 6), CMake project (NUCLEO), `.slcp` project (xG24). Replace `/app/answer.txt` on 5.2.
- Starter, gold and each wrong (at most three) build with the box's own command in the pinned image.
- Graded only on serial text. Nothing depends on LEDs, matrix or radio.
- Ranges with margin; gold passes every Verify; board facts measured through Verify first.
- The obvious fix works in the easy case and fails a stated case.
- `steps.md`: idea, trap, which checks catch it, bench measurements.
- UNO Q: grade from the last start line. PSoC 6: ship drivers or register notes. NUCLEO: commands may be sent. xG24: kit lies flat; no ambient values as absolutes.
- Grader input format: **not seen**. A firmware package cannot be complete until it is.

## The bar, from the accepted example (a radar fault-diagnosis task, Python)
- The prompt is short and reads like a work request. The detail (data layout, answer format, what is known) is in CONTEXT.md.
- The correct answer is computed from the shipped data by a reference solver inside gold.py, not typed in.
- Four wrong answers, each opening with a comment naming the one mistake.
- Twelve steps, one claim each, scored by code. Some steps check that a healthy item is **not** blamed.
- The task needs judgement across several cases, not one trick.
The reviewer's note praised the separation between models. Do not copy its content. Its grader and ranges are hidden.

## Ask the team for these (they decide what can be completed)
1. **The `dop` repository.** The full guide describes `dop new-task`, `dop build`, `dop check-grader` and committed example tasks. With it ZeeRicks1 can check a grader the way the platform does. The most useful single item.
2. **One working bench grader** for any board: how serial text reaches `report.py`. Without it no firmware package can be completed.
3. Whether `failure_category` uses the guide's list (`no_submission`) or the CAD brief's (`no_answer_file`). They differ; the CAD brief is used for CAD until told otherwise.
