# Review of the CAD pipeline (commit 88fcf42)

**To Claude: this is a code review of your work. Treat each finding in section D as a review comment: reproduce it, fix it, prove the fix by running it, and answer it. If a finding is wrong, say so with evidence.** The review was done by reading the code; nothing was run. Delivery rules are in DELIVERY.md.

## Rule for the harness
A **blocking** check exists only if the platform or its brief asks for it, or without it the upload cannot run. Anything else is a warning that is reported and never drops a case.

## A. All six types
1. Public files carry every obligation, with numbers and units. Nothing states the fix.
2. The correct answer scores 1.00; each wrong answer scores below 1.00 and fails only its named checks.
3. The uploaded scripts run **as uploaded**, with no harness environment variables, from the platform's paths.
4. `report.py` writes `/out/reward.json`. Failure categories: `wrong_answer`, `no_answer_file`, `build_failed`, `tests_failed`, `not_measured`, `tampering`, `budget_breach`. (CAD brief. The key name `failure_category` comes from the generic author guide.) Anything else is recorded as a harness error with no score.
5. A full grade takes under 15 minutes.
6. Handouts sit directly in `task/`, never nested.
7. `references/steps.md` is complete. Screen 5.2 names the real answer paths.

## B. CAD (FreeCAD)
Required by the brief:
- Hand-in `/app/part.FCStd` (visible solids, handout coordinates); `/app/part.py` as a second answer, not graded.
- Handouts: STEP plus text. PNG or JPEG only for a curve or figure, numbers also as text. No PDF.
- `gold.py` builds part, scene and `rules.json` in the grader image.
- At least two wrongs: `naive_a` (obvious design, misses the deciding clause) and `naive_b` (likely shortcut).
- A different valid design (other bought size, other fixing) is not failed.
- Every scored number from brief, handout or named standard; allowances; no designer-free size checked against gold.
- `steps.md`: Idea; Deciding clause (standard and clause number, plus a second source showing engineers apply it unprompted); Requirements table with scores; Gold's margins.
- The deciding fact is an unstated step in the **standard's** design procedure. Name the standard, not the clause.
- Not too easy. The brief's four causes from rejected hand-ins: (a) a handout states the deciding rule or gives a ready value; (b) the trap is on the bought part's data sheet or in every catalogue; (c) the standard's formulas arrive rearranged with hard clauses marked not applicable; (d) the interface sheet fixes every size and leaves one choice.
- Not a variant of the four accepted examples, a drawing transcription, textbook example, public CAD model, or merely long.
- Acceptance: Kimi K3.1 Pro full pass at most 2 of 5; at least one full pass overall; Verify SOUND.

## C. Firmware (all five)
- Hand-in is a folder: sketch (Nano Matter, UNO Q), ModusToolbox project (PSoC 6), CMake project (NUCLEO), `.slcp` project (xG24). Replace `/app/answer.txt` on 5.2.
- Starter, gold and each wrong (at most three) build with the box's own command in the pinned image.
- Graded only on serial text. Nothing depends on LEDs, matrix or radio.
- Ranges with margin; gold passes every Verify; board facts measured through Verify first.
- The obvious fix works in the easy case and fails a stated case.
- `steps.md`: idea, trap, which checks catch it, bench measurements.
- UNO Q: grade from the last start line. PSoC 6: ship drivers or register notes. NUCLEO: commands may be sent. xG24: kit lies flat; no ambient values as absolutes.
- Grader input format: **not seen**. A firmware package cannot be complete until it is.

## D. Review findings

Verdict: **changes requested.** As the code stands, a CAD package would fail on the platform.

### Blocking: fails on the platform
| # | Finding | Where | Reproduce | Done when |
|---|---|---|---|---|
| 1 | Without `ZR_ARGS`, gold and wrongs read handouts from `data/`; the platform has them in `/app/data/task/`. The gate always passes `ZR_ARGS`, so it cannot catch this | `verifier/build_skel.py`, `stages/gate.ts` | run an exported `06-gold.py` with no variables in a clean container | the DELIVERY.md rehearsal passes |
| 2 | Missing or empty answer is `no_submission`. The brief wants `no_answer_file` (missing) and `build_failed` (unopenable) | `verifier/grade_skel.py` | grade with no file | both categories seen in `reward.json` |
| 3 | `reward.json` has `info.category` and no `failure_category` | `verifier/report_skel.py` | grade a wrong design | field present with an accepted value |
| 4 | Uploaded `05-steps.md` is one line per check; the four-part note stays in `evidence/steps-full.md` | `stages/export.ts` | export and compare | both delivered; the operator told which goes where |
| 15 | Local FreeCAD image digest is `1964a009...` (status/deferred.json); the CAD build screen recorded `1ca6b6a0...` (platform.md). They are different images under one tag | `freecad/runner.ts`, config | compare the digests | image pinned by the platform's digest, re-read from the build screen; mismatch fails `doctor` |
| 16 | Export has no `form.json`; hooks, context and scored steps are not accounted for | `stages/export.ts` | export | every DELIVERY.md field present |

| 17 | `info.checks` is a list of objects. The platform's own runner writes a list of names, with details kept separately (GRADER-FORMAT.md) | `verifier/report_skel.py` | compare `reward.json` with GRADER-FORMAT.md | names in `info.checks` and `info.failed`; measurements in `info.details` |

### Blocking: likely rejected at review
| # | Finding | Where | Done when |
|---|---|---|---|
| 5 | The "standard" is the model's name for it; its edition is the book's and its "clause" a book page. The library has no design standard | `stages/ground.ts`, `workspace/sources.json` | standard, edition and clause come from the standard or an explicit quotation of it; otherwise stop and tell the operator what to add |
| 6 | No alternate valid design is built | `stages/gate.ts` | one is built, run and scores 1.00 |
| 7 | None of the four too-easy causes is checked | `stages/review.ts` | one review question each |
| 8 | "Upload folder" can nest handouts | `stages/export.ts` | files go directly in `task/`, checked in the rehearsal |

### Overboard: can reject good cases
| # | Finding | Change to |
|---|---|---|
| 9 | Second source must contain the same literal number | same rule, judged by review |
| 10 | Regexes fail on any "section 5" or "clause", on "reference" anywhere in check code, on substrings "gold" or "naive" | whole-word private file names block; the rest warns |
| 11 | Any six-word overlap with the deciding step fails | warn |
| 12 | A Jev "no" vetoes a passed question | triggers one more look |
| 13 | A check may be broken by only one wrong | allow both |
| 14 | PNG and JPEG handouts rejected | allow, numbers also in text |

Keep: number-in-source rule for standard values, static code screen, archive screening, fixture-run safety.

Items 9 to 12 may explain why no `make` had passed stage 1 on 26 Nov. That is a guess; check the journals.

### Also
The research marker is `failed` (20-card spot check unrecorded), so grounding is blocked until it is done. Finding 5 now has a route: public standards in STANDARDS.md. The five firmware types are not built; see each `tasks/<type>/REVIEW.md`.
