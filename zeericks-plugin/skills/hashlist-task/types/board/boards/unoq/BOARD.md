# Arduino UNO Q: Arduino sketch on Zephyr: box, board and builder settings

| Item | Value |
|---|---|
| Environment | Arduino UNO Q, arduino:zephyr 0.55.0 (pre-created, locked) |
| Limits | 4 CPU, 8 GiB memory, 8 GiB disk, 100 steps, 30 minutes working time, 15 minutes grader timeout, internet off |
| Image | ghcr.io/talentrator/dop-docker-images/arduino-unoq@sha256:b573aa9a42038a6b028ced9779d5d71cc0b561c78174b979d86e9e5702d9f00f |

## Board (brief diagram and box README)
- STM32U585 Cortex-M33 at 160 MHz, 2 MB flash (two banks, storage area), 786 kB available to a sketch. Board ABX00162.
- On chip: Zephyr kernel timers and threads, ADC, DAC, RTC, UART, SPI, I2C, CAN. No sensors.
- The Linux side (Qualcomm QRB2210) only flashes the microcontroller and relays Monitor output to USB.
- 8x13 LED matrix and RGB LEDs are not observed.

## Inside the box (locked /app/data/README.md, restated)
- arduino-cli 1.6.0, core arduino:zephyr 0.55.0 (FQBN `arduino:zephyr:unoq`) at `$ARDUINO_CORE`, arm-zephyr-eabi GCC 0.16.8, ArduinoGraphics 1.1.5, Arduino_RouterBridge 0.4.1.
- Hand-in: sketch folder `<name>/<name>.ino`.
- Build: `unoq-build /app/mysketch` -> .hex/.elf/.map in `./build/unoq/`. `unoq-build -h` for more.
- LED matrix: Arduino_LED_Matrix library, `renderBitmap(frame, 8, 13)`.
- Console: `Monitor.begin()`, `Monitor.print()` from Arduino_RouterBridge. Example at `/opt/arduino/user/libraries/Arduino_RouterBridge/examples/monitor/`.
- Absent: upload tools, App Lab, the Linux side, a debugger.
- **From the brief: the console can show lines from before the reset.** Print a start line and grade from the last one. Test the verifier with stale lines.

## Things that would break it
- The sketch is a loadable module the Zephyr loader starts: timing from reset includes the loader and, by default, waiting for Linux (`wait_linux_boot` is a board option).
- Stale lines from before reset can appear: print a start marker, grade from the last one, and test that.

`failure_category` is `null` on a full pass and `no_submission` when there is no serial text. A broken grader writes no file and exits non-zero.

---

# Arduino UNO Q: Arduino sketch on Zephyr: the brief

Summary in our own words. Read 2026-11-26. $150 per successful submission, several submissions allowed.

**The job.** An Arduino sketch task: a field bug, a timing problem, or a new requirement on a working sketch. Graded on a real UNO Q.

**Ideas the brief suggests (treat as excluded unless the mechanism differs):** A flash log surviving resets with even wear; flash erase stalling reads from the same bank; a timer or thread missing its deadline under load; ADC calibration.

**How it works.** Verify runs your correct and wrong solutions on the real board. Run hands the task in and models attempt it. Review follows; a task models solve easily is sent back or closed.

Everything else is common to the five briefs: types/board/BRIEF.md.
