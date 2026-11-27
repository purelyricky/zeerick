# Task type `psoc6-ai`

Facts, in reading order: ../_shared/contract.md, brief.md, box.md, books.md, ../_shared/builder-screens.md.

## For this type
- `zeericks1 make psoc6-ai`.
- Local compile: the image in environment/Dockerfile with the build command in box.md.
- Library domains: `psoc6-ai`, `fw-common`.
- Hand-in is a folder. In the upload map, tell the operator to replace `/app/answer.txt` on screen 5.2 with that folder, ending in `/`.

## Where to mine for the deciding idea
Clock domains across power modes, PDM and DMA clocking, executing while external flash is busy, interaction with the M0+ image, errata. The bench's surroundings are not stated: never score absolute orientation, sound level or radar scene.

## Checks that suit this board
Rates and counts against time; values at rest in wide bands measured by a probe first; state across reset.

## Do not
Build a trap on anything the box README already states (box.md). Invent the grader format.
