# Task type `uno-q`

Facts, in reading order: ../_shared/contract.md, brief.md, box.md, books.md, ../_shared/builder-screens.md.

## For this type
- `zeericks1 make uno-q`.
- Local compile: the image in environment/Dockerfile with the build command in box.md.
- Library domains: `uno-q`, `cortex-m33`, `fw-common`.
- Hand-in is a folder. In the upload map, tell the operator to replace `/app/answer.txt` on screen 5.2 with that folder, ending in `/`.

## Where to mine for the deciding idea
Instruction cache and voltage scaling, ADC1 against ADC4, DAC-to-ADC loopback, low-power timers, Zephyr tick and priority behaviour, flash program granularity, errata ES0499.

## Checks that suit this board
Same ranges and counts, always parsed from the last start line.

## Do not
Build a trap on anything the box README already states (box.md). Invent the grader format.
