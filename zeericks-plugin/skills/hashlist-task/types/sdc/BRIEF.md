# Timing constraints (SDC, OpenSTA) — the brief and the box

Condensed from the platform brief (read 27 November 2026). No draft was opened: the grader kit and worked example live inside a draft. $500. Pass bar: Kimi passes fully in at most 2 of 5; some run passes; Verify SOUND. Models: Kimi, Opus, Qwen, 5 each.

## The job
The model writes or repairs the SDC of a digital block after a real change (a new clock, a clock mux, a board revision, a new crossing), the way a timing engineer does before sign-off. A grader you write runs OpenSTA on your netlist with the model's SDC and measures what the constraints **do**, not what they say.

## The box
- OpenROAD-flow-scripts on linux/amd64: OpenSTA 3.2.0, Yosys 0.68, sky130_fd_sc_hd library (tt_025C_1v80); internet off; 150 steps, 1 hour.
- `/opt/sdc-signoff/run_sta.sh <netlist.v> <top> <file.sdc>` runs the sign-off STA: prints what the reader refused, the clocks, `check_setup` and the worst paths.
- Handouts: text files in one folder per block, `/app/<block>/`, with `docs/`, `netlist/`, `rtl/`, `constraints/` and `signoff/` (as in the worked example `/app/pdmrx/`).

## What the platform gives authors
A grader kit (`sdcgrade.py`, `sdcg.tcl`, `report.py`, `verifier.Dockerfile`) and the worked example `sdc-pdmrx-afifo`, inside the draft. **If the draft is available, use their kit**: it is what the reviewers trust. This plug-in's kit (`verifier/report.py`, `sta_query.tcl`, `plan.json`) is an independent fallback with the same idea: compare the candidate's slacks on planned paths to the reference's.

## Scored (brief)
Complete (every clock and I/O constrained), accurate (values match the documents), safe (no real path hidden by an exception; probe netlists catch it), not over-constrained. Any valid SDC passes, however written. The worked example is solved every time: copy its structure, not its difficulty.

## You supply
RTL and a netlist of 1,000–5,000 cells; a change note; a clock plan; datasheet tables; board notes; the old SDC; setup hook; prompt; reference SDC; **two differently written correct SDCs** (`references/alt_1.sdc`, `alt_2.sdc`); wrong SDCs plus an **empty** and a **prose** file; probe netlists; `plan.json`; a derivation script showing every value from the documents.

## Traps (brief and platform notes)
- Keep clock periods more than about 30 % apart, or a wrong clock assignment can pass by accident.
- OpenSTA has no `-datapath_only`.
- A probe only on single-cycle paths misses multicycle mistakes.
- Platform observation: Qwen missed the hold side of a stated duty-cycle spread in 4 of 6 runs (the bar is on Kimi).
- "Standard exceptions alone are not enough": a task that is only `set_false_path` between async clocks is too easy.
