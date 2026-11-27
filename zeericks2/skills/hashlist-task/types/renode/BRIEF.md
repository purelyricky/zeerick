# Zephyr firmware on simulated boards (Renode) — the brief and the box

Condensed from the platform brief (read 27 November 2026) and Talentrator's public image repository
(https://github.com/Talentrator/dop-docker-images, folders `zephyr-renode` and `zephyr-renode-v2`). $300. Pass bar: Kimi passes fully in at most 2 of 5 runs, some run passes, Verify SOUND. Models: Kimi, Opus, Qwen. One revision allowed if a model failed for another reason.

## The job
The model writes or fixes Zephyr firmware for a microcontroller, built with west and run on Renode, which simulates the board, its peripherals and time. Your grader builds the model's firmware, runs it on the simulated board under **scenarios the model has not seen**, and checks what the hardware did.

## The box (agent box; the grader box is the same image)
- Zephyr v4.4.2, Zephyr SDK 1.0.1, west, Renode 1.17.0; internet off; 100 model steps. The model works as user `engineer`.
- Boards: `nucleo_f767zi`, `stm32f4_disco`, `stm32f072b_disco`, `nrf52840dk/nrf52840`, `cortex_r8_virtual`.
- `zephyr-renode-run [-t secs] [-b board] [-e monitor-cmd]... [--resc] <build-dir>` runs a build headless for that many **virtual** seconds and prints the console UART. `--resc` prints the Renode script, which can be extended with button presses, sensor values and the like.
- Zephyr's samples are in `/opt/zephyrproject/zephyr/samples` — the model can read them, so a task a sample solves is worthless.
- Handouts: the project as a `.zip` plus text documents in `task/`; they arrive read-only in `/app/files/`. A setup hook (`hooks/setup.sh`) unpacks the project into `/app/<project>` (the kit uses `/app/project`).
- Optional hidden test bench under `task/lab/` (not used by the kit).

## Facts about the simulation (from the image README and RUNNER.md)
- Virtual time: the same image prints the same bytes every run. **Renode counts instructions, not cycles**: nucleo_f767zi runs about 462 M instructions per simulated second, no wait states, no caches, no bus contention, and I2C/SPI transfers take no time. Keep timing limits at the millisecond level.
- **stm32f4_disco**: the user button's GPIO interrupt does not reach Zephyr (EXTI routing not modelled). Use nucleo_f767zi for button/GPIO tasks.
- **STM32F7 I2C** does not NACK a missing device: a driver waits forever. Never build a task on a vanished sensor.
- Console characters injected at one instant all queue in the UART model: a firmware that reads slowly still gets them all. An "RX overrun under burst" task does not work in Renode.
- A CPU in WFI executes nothing; idle cost is only wake-ups. An idle firmware still runs at real time in wall-clock terms unless the run is bounded: every run has a wall-clock limit.
- After a CPU reset the image must be reloaded by the runner (zephyr-renode-run's script handles the machine reset through its own platform file; test any reset task with the kit's runner first).

## Grading
- Check what the simulated hardware did. Console text counts **only for values that depend on a hidden input** (numbers sent in, sensor or ADC values set by the scenario). "Prints ALERT" never scores.
- `no_uart_match` passes on silence: pair it with a check that something was printed.
- Every check proven both ways: a firmware that passes it and one that fails only it (that is what gold and the naives do).
- Rejected: Zephyr samples or tutorials, tasks hard only because they are long, tasks that rest on a Renode modelling error.

## Two grader runners (which one the platform box has is not yet confirmed)
- **Kit runner (default)** `verifier/runner.py`: our own. Takes the box's own `zephyr-renode-run --resc` script, splits the run at event instants and window edges, injects events as Monitor commands, switches the console to a new file at each window edge. Checks: `uart_value`, `uart_match`, `no_uart_match`, `uart_sequence`, `boot_count`, `flash_max`, `ram_max`. Unverified on the real image: that `CloseFileBackend` exists in Renode 1.17 (if not, drop `from_s`/`to_s` windows) and the Monitor command names of each board's peripherals (read them from the board's `.repl` with `--resc`).
- **zr-scenario** (in Talentrator's `zephyr-renode-v2` image, `/opt/zephyr-v2/bin/zr-scenario`): pin edges with deadlines, PWM, instruction counts, CPU resets, CAN. If `which zr-scenario` succeeds in the box, prefer it: write `zr-task.json` and scenario files in its format (its RUNNER.md is in the image) and make `report.py` call `zr-scenario grade`. Do not copy its code: the repository has no licence.

## Hand-in
Answer path `/app/project/` (screen 5.2). The grader copies only `src/`, `prj.conf`, `app.overlay`, `CMakeLists.txt`, `Kconfig`, `boards/` into a fresh folder and builds with `west build -b <board>` (edit `verifier/board.json`). Files the task fixes go in `locked_files`.
