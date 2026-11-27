# Review: `uno-q` (what must exist and be run before a package is delivered)

These were the conditions for building this type; it is built (see `../../PROGRESS.md`). Delivery rules: ../../DELIVERY.md. Facts below come from the box README and the public image source (github.com/Talentrator/dop-docker-images, read 2026-11-26). None of it has been run here.

## Blocking, all firmware types
| # | Finding | Done when |
|---|---|---|
| F1 | The type must be built | `make uno-q` authors a package |
| F2 | **Grader input format unknown.** No brief, form field or example shows how the bench's serial output reaches `report.py`. The site's Example task is a Python one and hides its grader | the team supplies a working example grader. Until then export is marked INCOMPLETE and no verifier is presented as runnable |
| F3 | The image is not on this machine | operator approves the pull; digest matches environment/Dockerfile; smoke test passes |
| F4 | Hooks were missing from our earlier spec | `form.json` states them; if used, rehearsed per DELIVERY.md |
| F5 | Hardware behaviour cannot be run here | package says `hardware_verified: false` until a Verify result is pasted back |

## Run before delivering
| Item | Value |
|---|---|
| Image | environment/Dockerfile (about 1.4 GB) |
| Smoke test | `unoq-smoke-test` |
| Build (the grader builds the same way) | `unoq-build /app/<sketch>` |
| Answer path on 5.2 | `/app/<sketch>/` containing `<sketch>.ino` |
| Bench flashing | full `.hex` (Zephyr loader plus sketch) after a mass erase, by OpenOCD on the board's Linux side |
| Console | Monitor over the MCU UART, relayed by arduino-router |

Rehearsal: starter, gold and every wrong are produced by their scripts in a fresh container, then built with the command above in another. Each exits 0 and writes its `.hex`. A build warning about the graded behaviour is read, not ignored.

## Things that would break it
- The sketch is a loadable module the Zephyr loader starts: timing from reset includes the loader and, by default, waiting for Linux (`wait_linux_boot` is a board option).
- Stale lines from before reset can appear: print a start marker, grade from the last one, and test that.
