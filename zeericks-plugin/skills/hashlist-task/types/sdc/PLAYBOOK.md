# SDC playbook

## The method
1. Seed from SEEDS.md: a real change with an effect on **both** setup and hold, needing figures from **two** documents.
2. RTL (Verilog, synthesizable, 1,000–5,000 cells after Yosys with sky130 hd) that really has the structure: the mux, the source-synchronous input, the divided clock. Synthesize in the box (`yosys`), keep the netlist in `task/<block>/netlist/` and `verifier/netlist.v`.
3. Documents in `task/<block>/docs/`: change note, clock plan, the external device's datasheet timing table (made up but self-consistent and labelled as the part's datasheet extract), board notes (trace delays, skews). Every number the SDC needs is in them; none is pre-combined.
4. `references/derive.py`: computes every SDC value from the document numbers (print each). The reference SDC uses those values. Put each derived value in `meta/derived.json` — `zr check` fails if one appears in the documents already combined.
5. Reference SDC (in `gold.py` and `verifier/reference.sdc`), two alternates written differently (other clock names, `-add_delay` style vs separate commands, generated clock defined from a different pin), and naives: the old SDC unchanged; the change applied to setup only; an exception too broad (hides a real path: the probe netlist catches it); empty; prose.
6. `plan.json`: one entry per clock, per planned path (setup and hold), per probe. Paths are chosen so each naive changes the slack of at least one by more than the tolerance and gold matches all.
7. Probe netlists: copies of the netlist with one extra real path (e.g. a synchronous path through a cell that a too-broad `set_false_path -from [get_clocks a]` would hide).

## Making it harder
- Duty-cycle spread or jitter given in the datasheet → half-cycle paths and hold, both sides.
- Source-synchronous input: launch on the device's clock, capture on a forwarded clock with board skew: `set_input_delay -max/-min` from tCO, trace delays, and skew, both edges for DDR.
- Clock mux: `set_clock_groups -physically_exclusive` vs `-logically_exclusive` vs `-asynchronous` — choosing wrong hides or over-constrains real paths.
- Generated clocks by divider registers: `create_generated_clock -divide_by` with `-source` on the right pin, inverted outputs.
- Multicycle: `-setup N` needs `-hold N-1` on the same paths.

## Never
A task that is solved by copying the worked example's structure with new numbers.
