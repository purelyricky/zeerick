# Task type `xg24-devkit`

Facts, in reading order: ../_shared/contract.md, brief.md, box.md, books.md, ../_shared/builder-screens.md.

## For this type
- `zeericks1 make xg24-devkit`.
- Local compile: the image in environment/Dockerfile with the build command in box.md.
- Library domains: `xg24-devkit`, `efr32xg24`, `cortex-m33`, `fw-common`.
- Hand-in is a folder. In the upload map, tell the operator to replace `/app/answer.txt` on screen 5.2 with that folder, ending in `/`.

## Where to mine for the deciding idea
Sensor power-enable sequencing, shared buses, external flash busy and deep power-down timing, energy modes with I2C or I2S in flight, errata. Flat and still gives a known gravity vector. Never score ambient light, sound, temperature or humidity as absolutes.

## Checks that suit this board
Gravity vector within a probed band; flash content across reset; timing ranges.

## Do not
Build a trap on anything the box README already states (box.md). Invent the grader format.
