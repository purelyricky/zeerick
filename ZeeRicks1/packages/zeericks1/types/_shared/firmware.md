# Rules shared by the five firmware briefs

## From the briefs (summarised)
- A real embedded job: field bug, wrong measurement, timing or power problem, or a new requirement on working code. It must end in firmware.
- The model builds as often as it likes and runs nothing. The bench builds the hand-in the same way, flashes a real board and reads serial text only. The board is erased before every flash and after every grade.
- The obvious fix must work in the easy case and fail a **stated** case (the brief's examples: after a reset, a lost interrupt, at start-up).
- Every graded property is in the model's files with numbers and units. Nothing visible spells out the fix.
- Ranges, not exact values. Margin on time limits. The correct solution passes on every Verify run. Board facts are measured on the bench through Verify before they are relied on.
- One correct solution and at most three wrong ones a competent engineer could plausibly write first.
- `references/steps.md`: the idea in one sentence, the trap, which checks catch it, anything measured on the bench.
- Every shipped file must be shareable, including for AI training. The author confirms at hand-in that they made the task without AI.

## Rules we add for ZeeRicks1
- **No trap the box README already gives away.** Read the board's box.md first.
- **The ideas each brief lists are excluded** unless the mechanism differs. Others will use them.
- **Output must not be fakeable.** Tie graded values to something measured on the chip, carried across a reset, or sent in over serial (NUCLEO). Keep a "prints the expected text" fixture that must fail.
- **Never** write option bytes, protection levels, or anything surviving a mass erase.
- The bench's grader input is unknown (the box notes). Mark packages `verifier_input: assumed`. Do not invent file names or report keys.
- Hardware: behaviour is checked by the team's Verify on the platform . Until a result is pasted back, label `hardware_verified: false`. 
- Never claim hardware behaviour without a pasted bench result. For unknown board facts, write a probe firmware first (no probe command is built).

