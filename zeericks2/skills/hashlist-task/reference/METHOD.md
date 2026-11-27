# The method: how the tasks that met the bar were made

Evidence: four CAD tasks with platform scores (27 November 2026). The two that met the bar (cad-7: Kimi 0/5 full; cad-1 harder: Kimi 1/5) were built by one model working freehand in one session with a checker, not by a judged pipeline. The two that failed printed the graded values in the prompt (10/10 and 8/10 full). Treat the rest as hypotheses that the next results will confirm or not.

## 1. Choose decisions, not a topic
A task separates models when it holds **several coupled engineering decisions**, each with a **plausible wrong reading that still produces a clean, self-consistent answer**. Hard geometry or long arithmetic alone does not do it (cad-1 took Opus 3–11 minutes and it still mostly passed; cad-7 took 1.5 minutes and it failed 3 of 5).

Good decisions: which clause applies here (a condition of a clause), which tolerance extreme is worst for *this* feature, which of two similar factors the standard uses for this data source, what a mating part's real geometry forces, which hardware build-up makes everything fit at once. Aim for 4–8 checks, each tied to one decision.

Weak: one recognition then arithmetic (cad-9 v1); one design rule however obscure (cad-2: 8/10); a lookup in a table on the bought part's data sheet.

## 2. Model the solver's beliefs before building anything (`zr beliefs`)
Write `references/beliefs.py` (template in the kit):
- `DATA`: the numbers the handouts will give.
- `TRUTH`: the beliefs a correct engineer holds. `WRONG`: one wrong belief per intended mistake, with `why`.
- `design(beliefs, data)`: the design a solver holding those beliefs would hand in — its natural choice, not a strawman.
- `checks(design, data)`: the true rules, named exactly as the grader's checks will be.
- `VARIANTS`: other valid designs (other sizes, clearances, build-ups); `space(data)`: a grid of designs.

`zr beliefs <id>` reports: does gold pass; which checks each wrong design fails; checks no wrong belief fails; wrong beliefs that fail nothing; valid variants that fail; limits that never bind alone; whether any design is feasible. **Tune DATA until** every wrong design fails its check by a clear margin, more than one correct design exists, and every limit binds somewhere. Then the wrong designs become `naive_*.py` and the rules become the grader. (cad-8's first data sets had no valid design at all, later ones had limits that never bound; cad-9's rework produced 12 wrong answers failing exactly the predicted checks.)

## 3. One generator script per task
Keep `build/generate.py` in the task folder (not uploaded): it writes handouts (STEP via `exportStep`), gold, the naives (from the wrong beliefs), valid variants, a cheat, the grader constants, and the prompt. A revision then changes data in one place and regenerates everything consistently. Use relative paths only.

## 4. Inputs, never results
The prompt and handouts carry what an engineer receives: mating parts as real solids, the hardware or data sheet, service loads, tolerances, installation directions, the standard and its edition. Never the values the checks measure. Every derived value goes into `meta/derived.json`; `zr check` fails the task if one is printed.

## 5. The grader accepts every valid answer
Measure regions and conditions, not gold's dimensions. Let the grader search what the solver was free to choose (cad-7 tries every washer count 0–5 for the submitted bolt). Run the valid variants from `beliefs.py` through it. Keep a full grade under about 3 minutes: reject cheaply (point probes, bounding boxes) before exact Booleans, exit early.

## 6. Check it for free, then hand it over
`zr check` (format, giveaways, STEP solids, naming, beliefs coverage) → `zr rehearse` once if the image is local (gold 1.00, each naive fails what `beliefs.json` predicted; a mismatch means one of the two is wrong — find out which) → `zr pack`. No model grades the task locally: the platform's Verify and Run do, and their scores come back with `zr result`.

## 7. Learn from every result
`zr result <id> --model kimi-k3.1-pro --scores 0.64,0.64,0.64,0.64,0.64 --lesson "..."`. Identical scores across runs mean one repeated misreading: worth knowing which check. When per-check failures are visible on the platform, record them with `--failed`.
