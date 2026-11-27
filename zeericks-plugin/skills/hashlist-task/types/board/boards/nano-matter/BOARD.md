# Arduino Nano Matter: Arduino sketch: box, board and builder settings

| Item | Value |
|---|---|
| Environment | Arduino Nano Matter, SiliconLabs:silabs 5.0.0 (pre-created, locked) |
| Limits | 4 CPU, 8 GiB memory, 8 GiB disk, 100 steps, 30 minutes working time, 15 minutes grader timeout, internet off |
| Image | ghcr.io/talentrator/dop-docker-images/arduino-nano-matter@sha256:7a5d426c70e473691565c16a0e9c3138d37f5b3e2cae1149d9a8b64a15ed97ae |

## Board (brief diagram and box README)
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

## Things that would break it
- Chip is EFR32MG24B210 (image README). Core clock 39 MHz per the box README.
- Flash the `.hex`, not `.sketch.hex`: a gold or grader that assumes the bootloader is already there is wrong.
- Radio stacks are options of the build command; the default is none.

`failure_category` is `null` on a full pass and `no_submission` when there is no serial text. A broken grader writes no file and exits non-zero.

---

# Arduino Nano Matter: Arduino sketch: the brief

Summary in our own words. Read 2026-11-26. $150 per successful submission, several submissions allowed.

**The job.** An Arduino sketch task: a field bug, a measurement that reads wrong, or a new requirement on a working sketch. Graded on a real Nano Matter.

**Ideas the brief suggests (treat as excluded unless the mechanism differs):** DAC waveform keeping its timing while other work runs; one FreeRTOS task starving another; settings in flash surviving reset or power loss; a timer drifting or missing a low-power wake-up.

**How it works.** Verify runs your correct and wrong solutions on the real board. Run hands the task in and models attempt it. Review follows; a task models solve easily is sent back or closed.

Everything else is common to the five briefs: types/board/BRIEF.md.
