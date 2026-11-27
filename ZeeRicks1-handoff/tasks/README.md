# Task types

`cad-freecad/` is built (`brief` and `box` ship in the studio; `platform.md` holds the platform observations). The five firmware types below are built; their facts also ship in `../../ZeeRicks1/packages/zeericks1/types/`.

## Five firmware types

One folder per brief, built from what the platform shows (captured 2026-11-26).

| Folder | Brief | Draft | Hand-in | Output |
|---|---|---|---|---|
| nano-matter/ | Arduino Nano Matter | task-mwxtksia | sketch folder | Serial |
| psoc6-ai/ | PSoC 6 AI Kit | task-mwxto5r3 | project folder | KitProg3 UART |
| uno-q/ | Arduino UNO Q | task-mwxtpnmy | sketch folder | Monitor |
| nucleo-h503rb/ | NUCLEO-H503RB | task-mwxtrarq | CMake project | USART3, grader can send commands |
| xg24-devkit/ | xG24 Dev Kit | task-mwxtt07y | .slcp project | VCOM |

Each folder: `README.md` (instructions), `brief.md`, `box.md`, `books.md`, `environment/Dockerfile`, `images/`.
`_shared/`: the common rules, the builder screens, the shared diagrams.

The images are screenshots of the platform, kept as private evidence. Do not ship them in a task package.

Each folder also has `REVIEW.md` (what blocks it and what must be run). Delivery rules and the form field list: ../DELIVERY.md.
