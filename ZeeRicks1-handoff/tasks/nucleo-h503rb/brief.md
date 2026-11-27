# NUCLEO-H503RB: C firmware with STM32CubeH5: the brief

Summary in our own words. Read 2026-11-26. $150 per successful submission, several submissions allowed.

**The job.** A firmware task: a field bug, a change of clock or timing, or a new requirement on a working project. Graded on a real board.

**Ideas the brief suggests (treat as excluded unless the mechanism differs):** A clock change silently breaking a timer or watchdog window; telling reset causes apart; data surviving reset in backup registers or flash; DMA racing the CPU; ADC calibration.

**How it works.** Verify runs your correct and wrong solutions on the real board. Run hands the task in and models attempt it. Review follows; a task models solve easily is sent back or closed.

Everything else is common to the five briefs: ../_shared/contract.md.
