# NUCLEO-H503RB: C firmware with STM32CubeH5: box, board and builder settings

| Item | Value |
|---|---|
| Draft | task-mwxtrarq (created 2026-11-26, empty) |
| URL | https://dop.hashlist.com/app/build/2a51e45f-f1bc-4482-be20-9e6b8297dd8b/files?brief=0bde4e8c-2a54-4f49-811c-8bc3f729342e |
| Environment | NUCLEO-H503RB, STM32CubeH5 1.7.0 (pre-created, locked) |
| Limits | 2 CPU, 4 GiB memory, 8 GiB disk, 100 steps, 30 minutes working time, 15 minutes grader timeout, internet off |
| Image | see environment/Dockerfile (access not tested) |

## Board (brief diagram, images/board-diagram.jpg, and box README)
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
