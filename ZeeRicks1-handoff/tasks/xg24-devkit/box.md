# xG24 Dev Kit: C firmware with Simplicity SDK: box, board and builder settings

| Item | Value |
|---|---|
| Draft | task-mwxtt07y (created 2026-11-26, empty) |
| URL | https://dop.hashlist.com/app/build/c84ba5eb-8a17-4855-bfa1-22e054670b65/files?brief=1f993932-09b1-4ee9-a850-b16cf44f18f9 |
| Environment | xG24 Dev Kit, Simplicity SDK 2026.6.2 (pre-created, locked) |
| Limits | 4 CPU, 8 GiB memory, 8 GiB disk, 100 steps, 30 minutes working time, 15 minutes grader timeout, internet off |
| Image | see environment/Dockerfile (access not tested) |

## Board (brief diagram, images/board-diagram.jpg, and box README)
- BRD2601B, EFR32MG24 (box README: EFR32MG24B310F1536IM48), Cortex-M33 at 78 MHz, 1536 kB flash, 256 kB RAM.
- ICM-20689 accel and gyro; Si7021 temperature and humidity; BMP384 pressure; VEML6035 light; Si7210 Hall; 2 x ICS-43434 microphones; 32 Mbit SPI flash (Zephyr docs name MX25R3235F); 2.4 GHz radio.
- RGB LED and 2 buttons are not observed.

## Inside the box (locked /app/data/README.md, restated)
- Simplicity SDK 2026.6.2 at `$SISDK`, slc-cli 6.0.22, GCC 14.2.Rel1 at `$ARM_GCC_DIR`, CMake, Ninja.
- Hand-in: a folder with one `.slcp` file and its sources, every source listed in the .slcp.
- Build: `sisdk-build /app/myproject` -> .hex/.s37/.bin/.out/.map in `./build/brd2601b/`. Extra arguments go to `slc generate`, e.g. `--with iostream_usart:vcom`.
- Start from an SDK sample, e.g. `$SISDK/platform_sample_app/app/common/example/iostream_usart_baremetal`. Bluetooth samples under `$SISDK/bluetooth_le_app/example`.
- Console: VCOM on USART0 through the board controller, 115200 8N1, component iostream_usart instance vcom.
- Absent: Zigbee, OpenThread, Wi-SUN, Z-Wave and Connect stacks; Simplicity Commander; a debugger.
