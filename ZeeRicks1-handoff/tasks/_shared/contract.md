# Rules shared by the five firmware types

## From the briefs (summarised)
- A real embedded job: field bug, wrong measurement, timing or power problem, or a new requirement on working code. It must end in firmware.
- The model builds as often as it likes and runs nothing. The bench builds the hand-in the same way, flashes a real board and reads serial text only. The board is erased before every flash and after every grade.
- The obvious fix must work in the easy case and fail a **stated** case (the brief's examples: after a reset, a lost interrupt, at start-up). See images/good-task.jpg.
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
- The bench's grader input is unknown (../../GRADER-FORMAT.md). Mark packages `verifier_input: assumed`. Do not invent file names or report keys.
- Hardware: behaviour is checked by the team's Verify on the platform (see VERIFICATION.md). Until a result is pasted back, label `hardware_verified: false`. 
- Never claim hardware behaviour without a pasted bench result. For unknown board facts, write a probe firmware first (no probe command is built).

## Local build
Each box is a pinned image (environment/Dockerfile per board, source repo named there: github.com/Talentrator/dop-docker-images). Compile starter, gold and wrong solutions inside it with the box's own build command. **Image access has not been tested**: pull it once and record the result before relying on it.

## Provenance
Packages stay labelled AI-authored. The harness never ticks or states an authorship confirmation. The operator states these are a separate batch people will rework. Whoever hands one in later is making that confirmation.

## Shared library (`fw-common`, `cortex-m33`)
| Book or document | Use | Edition confirmed by search? |
|---|---|---|
| Elecia White, Making Embedded Systems, 2nd ed. (O'Reilly) | Timing, interrupts, state | yes |
| Daniele Lacamera, Embedded Systems Architecture, 2nd ed. (Packt) | Boot, memory, flash, power | yes |
| Joseph Yiu, Definitive Guide to Arm Cortex-M23 and Cortex-M33 Processors | All boards except PSoC 6 | no |
| Joseph Yiu, Definitive Guide to Arm Cortex-M3 and Cortex-M4 Processors | PSoC 6 | no |
| Richard Barry, Mastering the FreeRTOS Real Time Kernel | Nano Matter, PSoC 6 | no |
| Arm Armv8-M Architecture Reference Manual | Authority for Cortex-M33 | no |

- https://www.oreilly.com/library/view/making-embedded-systems/9781098151539/
- https://www.oreilly.com/library/view/embedded-systems-architecture/9781803239545/

No book files were downloaded. The operator supplies no documents (../../SOURCES.md).
