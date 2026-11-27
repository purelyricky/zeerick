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

`failure_category` is `null` on a full pass and `no_submission` when there is no serial text. A broken grader writes no file and exits non-zero.

---

# NUCLEO-H503RB: C firmware with STM32CubeH5: the brief

Summary in our own words. Read 2026-11-26. $150 per successful submission, several submissions allowed.

**The job.** A firmware task: a field bug, a change of clock or timing, or a new requirement on a working project. Graded on a real board.

**Ideas the brief suggests (treat as excluded unless the mechanism differs):** A clock change silently breaking a timer or watchdog window; telling reset causes apart; data surviving reset in backup registers or flash; DMA racing the CPU; ADC calibration.

**How it works.** Verify runs your correct and wrong solutions on the real board. Run hands the task in and models attempt it. Review follows; a task models solve easily is sent back or closed.

Everything else is common to the five briefs: types/board/BRIEF.md.
