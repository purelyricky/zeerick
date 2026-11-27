# Task type `nucleo-h503rb`

Facts, in reading order: ../_shared/contract.md, brief.md, box.md, books.md, ../_shared/builder-screens.md.

## For this type
- `zeericks1 make nucleo-h503rb`.
- Local compile: the image in environment/Dockerfile with the build command in box.md.
- Library domains: `nucleo-h503rb`, `cortex-m33`, `fw-common`.
- Hand-in is a folder. In the upload map, tell the operator to replace `/app/answer.txt` on screen 5.2 with that folder, ending in `/`.

## Where to mine for the deciding idea
Clock tree changes and dependent peripherals, instruction cache with GPDMA, flash high-cycle area, reset flags, watchdog windows, errata ES0561 (it includes a DAC kernel clock limitation). Use serial commands to send a nonce or parameters after boot.

## Checks that suit this board
Responses that depend on values sent after boot; timing ranges; state across reset. Command protocol (line ending, timing) is not documented: design it to tolerate delay and both line endings.

## Do not
Build a trap on anything the box README already states (box.md). Invent the grader format.
