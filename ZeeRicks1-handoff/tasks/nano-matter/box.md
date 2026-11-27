# Arduino Nano Matter: Arduino sketch: box, board and builder settings

| Item | Value |
|---|---|
| Draft | task-mwxtksia (created 2026-11-26, empty) |
| URL | https://dop.hashlist.com/app/build/751b08a4-ad98-491b-bb92-bad9d76556c9/files?brief=395eedec-a647-4f97-8bea-d62de6c7f0d7 |
| Environment | Arduino Nano Matter, SiliconLabs:silabs 5.0.0 (pre-created, locked) |
| Limits | 4 CPU, 8 GiB memory, 8 GiB disk, 100 steps, 30 minutes working time, 15 minutes grader timeout, internet off |
| Image | see environment/Dockerfile (access not tested) |

## Board (brief diagram, images/board-diagram.jpg, and box README)
- Module MGM240SD22VNA (EFR32MG24), Cortex-M33, 1536 kB flash, 256 kB RAM, USB-C. Board ABX00112.
- **The core runs it at 39 MHz** (Arduino's user manual gives 78 MHz for the module). Use 39 MHz.
- No sensors. ADC (IADC: gain, oversampling, scan), DAC (VDAC, can feed the ADC), hardware and RTOS timers, FreeRTOS (the core runs on it), internal flash, sleep and wake-up timers.
- RGB LED, button and radio are not observed.

## Inside the box (locked /app/data/README.md, restated)
- Toolchain: arduino-cli 1.6.0, core SiliconLabs:silabs 5.0.0 (board `nano_matter`), gcc-arm-none-eabi 12.2. Core at `$ARDUINO_CORE`, libraries under `$ARDUINO_CORE/libraries`. No library downloads.
- Hand-in: a sketch folder with `<name>/<name>.ino` plus .h/.cpp files, e.g. `/app/mysketch/`.
- Build: `nano-matter-build /app/mysketch` -> `./build/nano_matter/<name>.hex` (bootloader and sketch), .elf, .map. It builds a copy of the folder.
- Protocol stack defaults to None. `-s matter|zigbee|ble_arduino|ble_silabs` selects one. The bench flashes the .hex with OpenOCD.
- Console: `Serial.begin(115200)` over USART0 through the on-board debugger. The grader reads what is printed from reset.
- Pins: `$ARDUINO_CORE/variants/nano_matter/pins_arduino.h`. LEDs LEDR, LEDG, LEDB are active low. Button `BTN_BUILTIN`.
- Absent: flasher, debugger, Arduino IDE, any library outside the core.
