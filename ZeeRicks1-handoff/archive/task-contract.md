# CAD task contract

> **Main design changed:** TASKER-AGENT.md replaces the fixed pipeline described here.

> **Testing and handover:** VERIFICATION.md and AUTHORING-QUALITY.md replace anything here about testing or submitting. The team runs tasks online by hand; ZeeRicks1 runs no model trials.

## Intake and outputs

Supply the real job context, function, machine interfaces, service loads and combinations, speed, duty, environment, material and process limits, purchased component options with data, governing standard and edition, original or authorized STEP geometry in shared coordinates,. Supply a review observation or candidate failure mode when available. The harness may derive the deciding engineering fact from the approved evidence. Record assumptions and return an actionable missing-input list when evidence cannot support a unique obligation or fair metric. Run internal fixtures separately from real-work candidates.

| Path or setting | Audience and contents |
|---|---|
| agent/PROMPT.md | Candidate model. Engineering request, all obligations, operating data and handout locations. Name the standard and edition, preserve designer freedom and ask for both output files. Keep the deciding clause and solution rationale private. |
| agent/CONTEXT.md | Optional candidate-facing context if supported. |
| environment/data/task/ | Candidate model. STEP mating geometry and text data sheets, with nominal dimensions, tolerances and required standard data where authorized. Use PNG/JPEG only for figures and also provide their numbers as text. |
| /app/part.FCStd | First declared answer. Grade visible solids in the assembly frame. |
| /app/part.py | Second declared file answer. Retain as run evidence. Exclude it from grading and never execute it during grading. |
| references/gold.py | Private build-time code. Creates reference part, measurement scene and rules.json in the grader image. |
| references/steps.md | Private. One-sentence idea, exact standard edition and clause plus separate handbook or maker evidence, requirements/check/mistake table and measured gold margins. |
| references/naive_a and naive_b | Private. Package actual reproducible native parts or generators using the target template's format. Supply expected failure IDs. Naive A is the first plausible design missing the deciding clause. Naive B is a likely shortcut. |
| verifier/grade.py and verifier/report.py | Private. Measured per-check results and deterministic weighted report in the target runner's expected format. |
| run evidence and export manifest | Author only. Build/image revisions, input hashes, provenance, validation matrix, timings, logs and artifact mappings. Store beside the submission tree. |

The evaluator mounts only approved handouts and the prompt. The verifier gets a read-only candidate answer and private scene/rules. Keep references, notes, research index and grading logic out of the agent filesystem. Treat FCStd ZIP/XML and STEP as untrusted inputs, enforce bounded parse/resources, disable macros and external fetches, and never run candidate Python. Probe actual saved visibility semantics, including body tips, groups, hidden helpers, links, placements and intentionally headless-generated documents. Test reference imports in the locked runtime. Distinguish input validation failures from infrastructure errors.

## Grader

One requirements row per obligation. Record requirement ID, brief sentence, exact source, unit, measure, valid interval, explicit measurement allowance, positive weight and failure cases. Use functional CAD measurements such as B-rep distances, boolean intersections, section-derived dimensions, contact/seating area, installation path clearances and independently derived engineering limits. For motion use a conservative continuous method or document an error bound from sampling. For stress use an analysis justified by the brief and admissible geometry, or narrow the task's documented engineering scope. Geometry cannot prove an invisible material/process claim without an allowed evidence channel, so choose observable requirements and keep a clear material input to every applicable calculation. Compare to sourced thresholds, never gold topology, object labels, face counts or chosen free dimensions.

For valid candidates, reward is sum of passed weights divided by total weight. Record each value, unit, limit, allowance, pass/fail and diagnostic. Use an exact pass vector for classification and avoid displaying a rounded incomplete result as a full pass. Conform to renderer precision and report schema through the verified platform adapter. Missing/invalid output scores zero and gets explicit failure diagnostics. Platform scripts and report transport require a real contract probe. Treat the local JSON schema as internal until verified.

## Proof and evaluation

**Scope override:** only the lean gate in architecture.md runs locally. The longer matrix below (alternate design, boundary cases, visibility tricks, repeat runs, model trials) is a checklist for the grader's design, and the platform's Verify and Run do the measuring. Design the grader to survive them, but do not build local harnesses for them.

Build gold+scene once in a fresh grader image; grade each fixture independently using the same read-only contract. Require gold at 1.00, both mistakes below 1.00 with exact named failures, and no-file/empty cases at zero. Test one distinct valid design, each boundary inside/outside allowance, obstructed assembly, visibility tricks and malformed output. Re-run for deterministic measurements and scores. Each full grade must complete in under 900 seconds on the pinned limits. Snapshot/check agent-visible contents for leaks.

Example local test matrix, illustrative arithmetic only. Suppose the requirements carry weights fit=3, assembly=2, deciding=5. Gold and the alternate design pass all (1.00), naive_a fails deciding only (0.50), naive_b fails assembly only (0.80), empty fails all (0.00). The author must produce actual measurements and exact failure sets from FreeCAD. This is a verifier fixture pattern for the separate project.

The platform runs the model matrix (five Kimi K3.1 Pro and five Claude Opus 5.5 trials). Do not run it locally. Use its results through `task revise` instead: inspect each failure for missing data, rounding, implementation error, budget exhaustion or the intended mistake, and revise facts and checks rather than cosmetic difficulty.

## Additions from the full CAD brief

Accepted-task rule on the target platform: Kimi K3.1 Pro at top effort passes every check in at most 2 of 5 runs, at least one run of either model passes fully, Verify says SOUND, and the checklist holds. A task that models fail only for a missing fact, a hidden limit or a faulty check is sent back once, with 14 days to fix.

Design rules for what the task turns on:

- The deciding fact is a step in the named standard's design procedure that the brief does not spell out. Name the standard and edition in the brief. Never name the clause or hint at it.
- Do not reuse the accepted examples (a rotary O-ring not stretched onto a shaft, seal cross-section limited by surface speed, locking elements in series losing capacity, a spring that buckles at full lift needing a guide) or close variants of them.
- Reject: parts transcribed from a drawing, textbook examples, parts copied from public CAD libraries, tasks that are hard only through length or step count.
- Every scored number comes from the brief, a handout or the named standard. A size the brief leaves to the designer is never checked against gold.
- Every measured check has an explicit allowance, for example ±0.01 mm on a tabulated size.

`references/steps.md` has four parts: Idea (one sentence), Deciding clause (standard, clause, and a second source such as a handbook or maker guide), Requirements table (brief sentence, check, and the wrong design that breaks only it, with its score), Gold's numbers (the margin for each check).

DOP scoring vocabulary, if the destination runner is the generic DOP scaffold: `reward` is a fraction. `reward == 1.0` implies `strict_pass`. `info.checks` lists every check and `info.failed` lists the failures. Failure categories are `no_submission`, `tampering`, `not_measured`, `build_failed`, `tests_failed`, `wrong_answer`, `budget_breach`. If the suite cannot run, write no file and exit nonzero. Each measurement is printed once. Keep the two canary comment lines in `agent/PROMPT.md` if the scaffold supplies them. Steps may carry points (1 to 5, on all or none) and `caught_by` names the mistakes written to fail a step. Judged steps need the reasoning written in the answer file. A CAD part cannot hold prose, so use measured checks and no judged steps.

The agent must not be able to reach the tests. Assume it will try. Bake all grader dependencies into the image at build time. If two conventions are both defensible, accept both.

## Autonomous operation

The intake is optional. `zeericks1 make` derives the case from the corpus (architecture.md). Every derived case carries source IDs, the deciding step, a plausible wrong design and an offline-derivability argument. A case missing any of these is discarded and the next candidate is tried.
