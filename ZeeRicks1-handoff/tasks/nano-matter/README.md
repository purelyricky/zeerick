# Task type `nano-matter`

Facts, in reading order: ../_shared/contract.md, brief.md, box.md, books.md, ../_shared/builder-screens.md.

## For this type
- `zeericks1 make nano-matter`.
- Local compile: the image in environment/Dockerfile with the build command in box.md.
- Library domains: `nano-matter`, `efr32xg24`, `cortex-m33`, `fw-common`.
- Hand-in is a folder. In the upload map, tell the operator to replace `/app/answer.txt` on screen 5.2 with that folder, ending in `/`.

## Where to mine for the deciding idea
VDAC-to-IADC loopback gives a truth the firmware cannot guess, which also blocks faked output. Reference warm-up and settling, energy modes against peripheral clocks, low-frequency oscillator choice, flash/NVM blocking and wear, core library behaviour against the chip manual. The 39 MHz core clock matters to any derived timing.

## Checks that suit this board
Ranges on codes and periods; counts against elapsed time; state found after a software reset.

## Do not
Build a trap on anything the box README already states (box.md). Invent the grader format.
