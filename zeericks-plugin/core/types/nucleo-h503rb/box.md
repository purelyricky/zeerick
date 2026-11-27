# NUCLEO-H503RB: C firmware with STM32CubeH5: box, board and builder settings

| Item | Value |
|---|---|
| Environment | NUCLEO-H503RB, STM32CubeH5 1.7.0 (pre-created, locked) |
| Limits | 2 CPU, 4 GiB memory, 8 GiB disk, 100 steps, 30 minutes working time, 15 minutes grader timeout, internet off |
| Image | ghcr.io/talentrator/dop-docker-images/stm32cube-h5@sha256:f0c94ffbab9e9d8092a6eb248c9a90f44c484bd8130784e046179a9aed8a6879 |

## Board (brief diagram and box README)
- STM32H503RBT6 Cortex-M33 with FPU, up to 250 MHz, 128 kB flash at 0x08000000, 32 kB RAM. Board MB1814.
- HSI 32 MHz and a 24 MHz crystal, PLL; general, advanced and low-power timers; independent and window watchdogs; 12-bit ADC and DAC with internal temperature sensor; GPDMA with linked lists; RTC and backup registers; flash and reset flags; UART, SPI, I2C, I3C, FDCAN.
- No sensors. LED LD2 and button B1 are not observed.
- **The grader reads USART3 and can type commands into it.**

## Inside the box (locked /app/data/README.md, restated)
- STM32CubeH5 1.7.0 at `$STM32CUBEH5` (CMSIS, HAL, LL, BSP, ThreadX, CMSIS-RTOS2, USBX), Arm GNU Toolchain 14.3.Rel1, CMake, Ninja.
- Hand-in: a project folder with a CMakeLists.txt that includes `$ENV{STM32H5_CMAKE}/stm32h5.cmake` and calls `stm32h5_firmware(name SOURCES ... INCLUDES ...)`. Options: DEFINES, LINKER_SCRIPT, BSP, THREADX, CMSIS_RTOS2, LL.
- Build: `stm32h5-build /app/myproject` -> .elf/.hex/.bin/.map in `./build/`. Template `/opt/st/templates/hello`; ST examples under `$STM32CUBEH5/Projects/NUCLEO-H503RB/Examples`.
- Console: USART3, PA4 TX, PA3 RX, AF13, 115200 8N1 over the ST-LINK. Define `__io_putchar` for printf; stdout is line-buffered.
- Clock after reset: 32 MHz HSI. The README tells the model to define `SysTick_Handler` calling `HAL_IncTick()`, so that cannot be the trap.
- LD2 PA5 active high; B1 PC13 reads 1 when pressed.
- Absent: STM32CubeMX, CubeProgrammer, a debugger, other boards' projects.

## Things that would break it
- ST's UART_Printf example uses 7 bits and odd parity; the bench reads 8N1. A starter copied from it would be wrong.
- A project without CMakeLists.txt is built as an ST example.
- Command protocol is undocumented: accept both line endings and delayed input.

## How the studio runs your package (the rehearsal)
No board exists here, so behaviour is never run. Fresh containers, network off:
1. `task/` files copied to `/app/data/task/`, then `hooks/setup.sh` if present, `python3 references/<script>.py` with working folder `/app`, `hooks/teardown.sh` if present. The script must create your answer folder (for example `/app/myproject/`).
2. That folder is built exactly as the bench builds it: `stm32h5-build <folder>`. It must exit 0 and leave a `.hex` under `/app/build/`.
3. `verifier/report.py` grades a saved serial transcript placed at `/app/serial.log`, and writes `/out/reward.json`. How the real bench hands serial text over has never been seen: this path is an ASSUMPTION.

## `/out/reward.json`
```json
{"reward": 0.5, "strict_pass": false, "counters": {}, "failure_category": "wrong_answer", "flags": [],
 "info": {"checks": ["name_a", "name_b"], "failed": ["name_b"], "details": {"name_b": "what was measured"}}}
```
`failure_category` is `null` on a full pass and `no_submission` when there is no serial text. A broken grader writes no file and exits non-zero.
