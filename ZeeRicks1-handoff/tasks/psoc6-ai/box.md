# PSoC 6 AI Kit: C firmware with ModusToolbox: box, board and builder settings

| Item | Value |
|---|---|
| Draft | task-mwxto5r3 (created 2026-11-26, empty) |
| URL | https://dop.hashlist.com/app/build/9906b55c-f5c7-46d0-91e9-bd56b362102d/files?brief=10449811-55aa-4f75-8552-e02e97bf45a0 |
| Environment | CY8CKIT-062S2-AI, ModusToolbox PDL 3.19.0 (pre-created, locked) |
| Limits | 4 CPU, 8 GiB memory, 8 GiB disk, 100 steps, 30 minutes working time, 15 minutes grader timeout, internet off |
| Image | see environment/Dockerfile (access not tested) |

## Board (brief diagram, images/board-diagram.jpg, and box README)
- CY8C624ABZI-S2D44: Cortex-M4F at 150 MHz (the task's code) and Cortex-M0+ (Infineon's prebuilt sleep image). 2 MB flash, 1 MB SRAM.
- BMI270 accel and gyro; BMM350 magnetometer; DPS368 pressure; digital PDM MEMS microphone; BGT60TR13C 60 GHz radar; QSPI NOR flash; deep sleep, WDT, RTC.
- 2 LEDs and 1 button are not observed. Console is the KitProg3 USB UART.

## Inside the box (locked /app/data/README.md, restated)
- Libraries in `/opt/mtb/libs`: BSP TARGET_CY8CKIT-062S2-AI 5.0.1 (generated pin and clock code), mtb-pdl-cat1 3.19.0, mtb-hal-cat1 2.7.4, retarget-io 1.9.0, core-lib, cmsis, cat1cm0p, freertos 10.6.202, abstraction-rtos, clib-support.
- **No sensor drivers.** A task using a sensor ships a driver or register notes.
- Examples in `/opt/mtb/examples` (hello world, GPIO interrupt, UART, PWM). Templates in `/opt/mtb/templates`: `blinky`, `blinky_freertos`.
- Arm GNU Toolchain 14.3, make, ninja, python3. Absent: ModusToolbox tools package (configurators, library manager, project creator, OpenOCD).
- Hand-in: the project folder, e.g. `/app/myproject/`.
- Build: `psoc6-build /app/myproject` -> NAME.elf/.hex/.bin/.map in `./build`. Laid out like a ModusToolbox code example; an optional Makefile is read; FreeRTOS needs `COMPONENTS=FREERTOS RTOS_AWARE` and a `FreeRTOSConfig.h`.
- Console: 115200 8N1; `cybsp_init()`, enable IRQs, `cy_retarget_io_init(...)`, then printf. End lines with a newline.
- Pins and clocks: `/opt/mtb/libs/TARGET_CY8CKIT-062S2-AI/config/GeneratedSource/cycfg_pins.h`, `cybsp_types.h`. LEDs P5_3, P5_4 active high; button reads 0 when pressed.
