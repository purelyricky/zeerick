# PSoC 6 AI Kit: C firmware with ModusToolbox: box, board and builder settings

| Item | Value |
|---|---|
| Environment | CY8CKIT-062S2-AI, ModusToolbox PDL 3.19.0 (pre-created, locked) |
| Limits | 4 CPU, 8 GiB memory, 8 GiB disk, 100 steps, 30 minutes working time, 15 minutes grader timeout, internet off |
| Image | ghcr.io/talentrator/dop-docker-images/mtb-psoc6@sha256:bd6185f02276b75d313fd857620f573480685d86c58b0dbf301108c511ad1a07 |

## Board (brief diagram and box README)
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

## Things that would break it
- The box is not the ModusToolbox tools package: a project's `deps/*.mtb` files are ignored and there is no Device Configurator. Pins and clocks change only at run time.
- CORE must be CM4; the M0+ runs a prebuilt sleep image at 0x10000000, the application starts at 0x10002000.
- No sensor drivers: ship one whose licence allows it, or register notes. Compile it in the rehearsal.

## How the studio runs your package (the rehearsal)
No board exists here, so behaviour is never run. Fresh containers, network off:
1. `task/` files copied to `/app/data/task/`, then `hooks/setup.sh` if present, `python3 references/<script>.py` with working folder `/app`, `hooks/teardown.sh` if present. The script must create your answer folder (for example `/app/myproject/`).
2. That folder is built exactly as the bench builds it: `psoc6-build <folder>`. It must exit 0 and leave a `.hex` under `/app/build/`.
3. `verifier/report.py` grades a saved serial transcript placed at `/app/serial.log`, and writes `/out/reward.json`. How the real bench hands serial text over has never been seen: this path is an ASSUMPTION.

## `/out/reward.json`
```json
{"reward": 0.5, "strict_pass": false, "counters": {}, "failure_category": "wrong_answer", "flags": [],
 "info": {"checks": ["name_a", "name_b"], "failed": ["name_b"], "details": {"name_b": "what was measured"}}}
```
`failure_category` is `null` on a full pass and `no_submission` when there is no serial text. A broken grader writes no file and exits non-zero.
