# Board playbook

## The method
1. Read `boards/<board>/BOARD.md` (box README facts, traps already given away by the README, excluded ideas).
2. Pick a seed from SEEDS.md that the board's chip really has, and whose behaviour shows in serial text that cannot be faked.
3. Starter in `task/` (the working project with the defect), plus what the engineer would really get: the field report or bench log (made up, labelled as from "the field"), and datasheet or reference-manual **extracts** you have checked against the real document (quote register names and bit positions exactly; give the document number and revision).
4. Gold: complete project at the answer folder; builds with the box command (`zr rehearse <id>` builds gold and naives if the image is present; it never runs them).
5. Naives (1–3): the obvious fix; the fix that works until the stated case.
6. `verifier/report.py`: start marker, `last_boot()`, one function per check, ranges. Write **made-up transcripts** in `meta/fixtures/` for gold, each naive, a fake that prints the expected text, stale lines before a reset, and empty; list the reward each must get in `meta/fixtures.json`; `zr selftest <id>` runs them (plain Python, no model).
7. Prompt: field report language; every graded number with units; the answer folder and build command.

## Making it harder
- The stated case is one the model cannot test (it never runs code): after a watchdog reset, at a counter wrap, when two interrupts coincide, at the first second after power-up.
- Two documents combine: the reference manual's clock tree and the datasheet's electrical limit; the errata's workaround and the HAL default.
- The value printed must come from a computation over measured data (e.g. calibrated temperature from the factory calibration values in system memory — the address and formula come from the datasheet extract).

## Grading margins
Real silicon varies: internal temperature sensor ±several °C, HSI frequency ±1–2 %, ADC offset. Use ranges wide enough for every board on the bench and narrow enough that the naive misses. Say in steps.md what was measured on the bench, or "nothing relied on".
