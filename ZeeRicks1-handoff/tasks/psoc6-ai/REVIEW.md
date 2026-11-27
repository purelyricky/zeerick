# Review: `psoc6-ai` (what must exist and be run before a package is delivered)

These were the conditions for building this type; it is built (see `../../PROGRESS.md`). Delivery rules: ../../DELIVERY.md. Facts below come from the box README and the public image source (github.com/Talentrator/dop-docker-images, read 2026-11-26). None of it has been run here.

## Blocking, all firmware types
| # | Finding | Done when |
|---|---|---|
| F1 | The type must be built | `make psoc6-ai` authors a package |
| F2 | **Grader input format unknown.** No brief, form field or example shows how the bench's serial output reaches `report.py`. The site's Example task is a Python one and hides its grader | the team supplies a working example grader. Until then export is marked INCOMPLETE and no verifier is presented as runnable |
| F3 | The image is not on this machine | operator approves the pull; digest matches environment/Dockerfile; smoke test passes |
| F4 | Hooks were missing from our earlier spec | `form.json` states them; if used, rehearsed per DELIVERY.md |
| F5 | Hardware behaviour cannot be run here | package says `hardware_verified: false` until a Verify result is pasted back |

## Run before delivering
| Item | Value |
|---|---|
| Image | environment/Dockerfile (about 0.9 GB) |
| Smoke test | `psoc6-smoke-test` |
| Build (the grader builds the same way) | `psoc6-build /app/<project>` |
| Answer path on 5.2 | `/app/<project>/` |
| Bench flashing | `.hex` with Infineon's OpenOCD through KitProg3 |
| Console | SCB5 (P5_1/P5_0) via KitProg3, 115200 8N1 |

Rehearsal: starter, gold and every wrong are produced by their scripts in a fresh container, then built with the command above in another. Each exits 0 and writes its `.hex`. A build warning about the graded behaviour is read, not ignored.

## Things that would break it
- The box is not the ModusToolbox tools package: a project's `deps/*.mtb` files are ignored and there is no Device Configurator. Pins and clocks change only at run time.
- CORE must be CM4; the M0+ runs a prebuilt sleep image at 0x10000000, the application starts at 0x10002000.
- No sensor drivers: ship one whose licence allows it, or register notes. Compile it in the rehearsal.
