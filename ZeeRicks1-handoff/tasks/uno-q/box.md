# Arduino UNO Q: Arduino sketch on Zephyr: box, board and builder settings

| Item | Value |
|---|---|
| Draft | task-mwxtpnmy (created 2026-11-26, empty) |
| URL | https://dop.hashlist.com/app/build/53a7f18e-437c-4cb8-92aa-4c30288f94f4/files?brief=b47f69e9-1377-46ee-a198-e5eaf65ef973 |
| Environment | Arduino UNO Q, arduino:zephyr 0.55.0 (pre-created, locked) |
| Limits | 4 CPU, 8 GiB memory, 8 GiB disk, 100 steps, 30 minutes working time, 15 minutes grader timeout, internet off |
| Image | see environment/Dockerfile (access not tested) |

## Board (brief diagram, images/board-diagram.jpg, and box README)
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
