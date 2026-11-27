# Firmware on a real board — the brief shared by the five boards

Condensed from the five board briefs and their drafts (read 26–27 November 2026). $150 each. Pass bar: no number; a reviewer judges whether models solved it too easily (dashboard card: 6 trials, 1 model; screen 7.1 shows a staged run of Kimi K3, Claude Opus 5.5, Qwen3.8 Max). Board-specific facts are in `boards/<board>/BOARD.md`.

## The job
A real embedded job: a field bug, a wrong measurement, a timing or power problem, or a new requirement on working code. It ends in firmware. The model builds as often as it likes and **runs nothing**. The bench builds the hand-in the same way, flashes a real board, and reads its serial text. The board is erased before every flash and after every grade.

## Rules (brief)
- The obvious fix works in the easy case and fails a **stated** case (after a reset, a lost interrupt, at start-up).
- Every graded property is in the model's files with numbers and units. Nothing visible spells out the fix.
- Ranges, not exact values. Margin on time limits. The correct solution passes on every Verify run.
- Board facts are measured on the bench through Verify before they are relied on.
- One correct solution and at most **three** wrong ones a competent engineer could plausibly write first.
- `references/steps.md`: the idea, the trap, which checks catch it, anything measured on the bench.
- Ideas each brief lists are taken by others: excluded unless the mechanism differs (see BOARD.md).

## Builder screens
3.1 task files (`/app/data/task/`; one locked `/app/data/README.md` per box) · 4.1 title · 4.2 optional CONTEXT · 4.3 PROMPT · 5.1 steps (one per line, up to 20) · 5.2 answer = a folder ending in `/` (replace `/app/answer.txt`) and `references/gold.py` · 5.3 `naive_*.py` · 5.4 `verifier/` with `report.py` writing `/out/reward.json`. Verify must pass before Submit is enabled.

## THE OPEN QUESTION: how serial text reaches report.py
Not written anywhere we have read. A grader that guessed (`/app/serial.log`) scored a correct NUCLEO answer 0.00. The kit's `read_serial()` therefore:
1. looks in every plausible place (environment variables, files in /app, /out, /tmp, stdin without blocking);
2. reports where it found the text in `info.details.serial_source`, or, if nothing, lists what it saw (names only).
So **the first Verify answers the question.** Then run `zr confirm-serial <id> "<source>"`; it is recorded in `lessons/board.md` and every later board task uses it. Until then each package says `serial source: unconfirmed`. Asking Hashlist in Messages is the faster route; a person must do that.

## Non-fakeable output
Grade values that depend on something measured on the chip (ADC of the internal temperature sensor or reference voltage within a physical range, a timer measured against another clock, a counter carried across a reset), or on input the bench types in (NUCLEO's grader can type commands into USART3). A "prints the expected text" fixture must fail.

## Never
Write option bytes, protection levels, or anything that survives a mass erase.
