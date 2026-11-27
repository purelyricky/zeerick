# Rules for every task type

Read once per task. About 1,200 words. Platform facts were read on 25–27 November 2026; recheck the brief on the platform if a run fails for a reason this file does not explain.

## The platform in five lines
1. The solving model gets `agent/PROMPT.md` (and optional `agent/CONTEXT.md`) and the files in `task/` (it sees them at `/app/data/task/`; non-text files also at `/app/files/`). Internet off, step limit, its own box.
2. It leaves files at the **answer paths** set on screen 5.2. Replace the default `/app/answer.txt` unless the brief uses it.
3. The grader image gets `verifier/` at `/tests/`; `python3 /tests/report.py` writes `/out/reward.json`.
4. **Verify** runs `references/gold.py` (must score 1.00) and each `references/naive_*.py` (must score less). SOUND only means gold beat the naives. It says nothing about difficulty.
5. **Run** has models attempt it. The bar on most briefs: Kimi passes fully in at most 2 of 5 runs, and at least one run of some model passes. A task every model solves comes back as "too easy".

## `/out/reward.json`
```json
{"reward": 0.75, "strict_pass": false, "counters": {}, "failure_category": "wrong_answer", "flags": [],
 "info": {"checks": ["a", "b", "c", "d"], "failed": ["b"], "details": {"b": "measured 4.2 mm, need >= 5.0"}}}
```
- `info.checks` and `info.failed` are lists of check **names**; scored steps refer to them.
- `failure_category` is `null` on a full pass. A grader that cannot run writes no file and exits non-zero. Never score a candidate for the grader's own fault.
- `types/_common/reward.py` writes this; copy it into `verifier/` (the kits already do).

## What makes a task good (the platform's own words, condensed)
- It reads like a work request an engineer really receives: the problem, how often, when. Never the cause, the method, the answer, or anything about grading.
- It is hard **for the right reason**: the obvious solution works in the easy case and fails a stated case. Never hard through length, hidden facts, tool quirks, or a planted trick.
- Every rule the grader holds is written where the solver can read it (prompt, handouts, or the named standard/datasheet the prompt points to).
- Any valid answer passes. Never fail a design for differing from yours (another bought size, another clocking angle, another code structure, other units).
- The correct answer is computed by `gold.py` from data, not typed in.
- Several checks, each tied to one decision. A slip in one decision loses one check, so scores spread.

## The single most common reason for "too easy"
**The prompt gives the values the grader checks.** Platform review of a ZeeRicks CAD task, verbatim in substance:
> Do not give the lip band, the lip height and the route angles as numbers. Give the real inputs an engineer gets (the pulley model, the cable specification, the lead directions of the installation, and the standard), and let the solver derive the cable route and the guard extent from them. Keep the existing probe checks on the values the solver must derive.

So: list every value the solver must work out in `meta/derived.json`:
```json
[{"name": "guard lip band (deg)", "value": 38.0, "unit": "deg", "tol": 0.5}, ...]
```
`zr check` fails the task if any of them is printed in the prompt, the context or a text handout. Aim for **at least three independent derived values**, each with its own check, so getting one right does not give away another.

## Handouts must be real
- A STEP file needs solid geometry, not a header. `zr check` counts solids and faces. (A platform review sent a task back because `pulley.step` had a header and no geometry.)
- No PDF in any brief. Pictures only for a curve or figure, with its numbers also as text.
- A datasheet extract states what the real document states. Never invent a part number, a register, a clause or a value. If you quote a standard, quote it exactly and give the edition.

## Wrong answers (`references/naive_*.py`)
- Each is a complete answer a competent engineer could plausibly hand in first; its first line is a comment naming its **one** mistake.
- Each must lose a check that measures the value it gets wrong, and only for that reason.
- Not strawmen. "Forgot to do anything" is not a naive; the empty answer is the grader's own test.

## The grader
- Measures the result (geometry, hardware behaviour, timing reports, solver output), not the text or code style.
- Ranges and tolerances, not exact values. Margins on time limits.
- Cannot be fooled by: an empty answer, an unreadable file, an answer that prints the expected text, an answer that copies a handout unchanged.
- Never executes code from the answer except where the brief requires building it (firmware) — then it builds and runs it in the simulator or bench only.
- Keep the measuring code in small named functions; one check = one function = one name in `info.checks`.

## Files in every task
| Path | Screen | What |
|---|---|---|
| `title.txt` | 4.1 | short, specific title |
| `agent/PROMPT.md` | 4.3 | the work request |
| `agent/CONTEXT.md` | 4.2 | optional: data layout, answer format |
| `task/` | 3.1 | handouts |
| `hooks/setup.sh` | 3.1 | optional setup hook |
| `references/gold.py` | 5.2 | builds the correct answer at the answer paths |
| `references/naive_*.py` | 5.3 | one wrong answer each |
| `references/steps.md` | 5.1 | the note: idea, deciding fact and source, requirements table (requirement, check name, naive that fails it), margins |
| `verifier/` | 5.4 | `report.py` and everything it needs |
| `IDEA.md` | not uploaded | `Idea:` line, candidates, self-check |
| `HANDOFF.md` | not uploaded | for the human who revises it |
| `meta/derived.json` | not uploaded | values the solver must derive |

## Labelling
Every package is an AI-authored benchmark task. Nothing uploaded mentions ZeeRicks, Claude, OpenCode, an agent or a tasker, and nothing claims a human wrote it. `zr check` enforces the words; you enforce the spirit.

## Never
- Contact dop.hashlist.com or press anything on the platform. People do that.
- Copy a public task, sample, tutorial, benchmark or the platform's worked example.
- Reuse or vary an idea in `zr ledger` or the excluded list in the type's BRIEF.md.
