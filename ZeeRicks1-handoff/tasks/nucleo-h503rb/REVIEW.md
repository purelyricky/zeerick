# Review: `nucleo-h503rb` (what must exist and be run before a package is delivered)

These were the conditions for building this type; it is built (see `../../PROGRESS.md`). Delivery rules: ../../DELIVERY.md. Facts below come from the box README and the public image source (github.com/Talentrator/dop-docker-images, read 2026-11-26). None of it has been run here.

## Blocking, all firmware types
| # | Finding | Done when |
|---|---|---|
| F1 | The type must be built | `make nucleo-h503rb` authors a package |
| F2 | **Grader input format unknown.** No brief, form field or example shows how the bench's serial output reaches `report.py`. The site's Example task is a Python one and hides its grader | the team supplies a working example grader. Until then export is marked INCOMPLETE and no verifier is presented as runnable |
| F3 | The image is not on this machine | operator approves the pull; digest matches environment/Dockerfile; smoke test passes |
| F4 | Hooks were missing from our earlier spec | `form.json` states them; if used, rehearsed per DELIVERY.md |
| F5 | Hardware behaviour cannot be run here | package says `hardware_verified: false` until a Verify result is pasted back |

## Run before delivering
| Item | Value |
|---|---|
| Image | environment/Dockerfile (about 1 GB) |
| Smoke test | `stm32h5-smoke-test` |
| Build (the grader builds the same way) | `stm32h5-build /app/<project>` |
| Answer path on 5.2 | `/app/<project>/` with `CMakeLists.txt` |
| Bench flashing | with probe-rs |
| Console | USART3 via ST-LINK, 115200 8N1; the grader can type into it |

Rehearsal: starter, gold and every wrong are produced by their scripts in a fresh container, then built with the command above in another. Each exits 0 and writes its `.hex`. A build warning about the graded behaviour is read, not ignored.

## Things that would break it
- ST's UART_Printf example uses 7 bits and odd parity; the bench reads 8N1. A starter copied from it would be wrong.
- A project without CMakeLists.txt is built as an ST example.
- Command protocol is undocumented: accept both line endings and delayed input.
