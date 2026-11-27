# Renode seeds: real firmware failures Renode can show

Check `zr ledger --type renode` first. Each seed names how the grader observes it.

| # | Seed | Why a strong solver slips | How it is observed | Sources to read |
|---|---|---|---|---|
| 1 | Periodic sampling built from `k_msleep(period)` after the work drifts; a count of samples over N seconds or a timestamped average is wrong | `k_sleep` rounds up to the next tick and adds the work time; the fix is an absolute timeout or a periodic `k_timer` | console value computed from hidden ADC values fed at known instants; sample count in window | Zephyr discussion #72751 (maintainer: use absolute timeouts, `sys_timepoint`, periodic `k_timer`) https://github.com/zephyrproject-rtos/zephyr/discussions/72751 ; Zephyr kernel timing docs |
| 2 | Button debounce that counts bounces, or misses short real presses, or double-counts on release bounce | the obvious fix (ignore edges for X ms after an edge) fails a stated case (press shorter than X, or release bounce) | Monitor GPIO events at µs instants; firmware reports count after a hidden press pattern | Ganssle, "A Guide to Debouncing" http://www.ganssle.com/debouncing.htm |
| 3 | Command parser on the console: line framing with CR, LF, CRLF; a command split across two bursts; over-long line must be rejected without losing the next | most fixes handle the visible example only | `uart_in` at hidden instants; console reply values depend on the hidden numbers | Zephyr `uart_irq_*` and `uart_poll_in` docs |
| 4 | Watchdog that resets a hung state machine; the reset cause and a counter must survive and be reported after reboot | retained memory needs a noinit section and validity check; first boot vs warm boot | `boot_count`; reported counter value after scenario-forced hang | Zephyr `hwinfo_get_reset_cause`, `retained_mem`; ST reference manual RCC_CSR reset flags |
| 5 | Moving-average or IIR filter in fixed point on ADC samples overflows at the hidden extreme input or loses precision | int16 intermediate, wrong shift order | ADC `FeedSample` with hidden values; reported filtered value within range | Lyons, *Understanding DSP* (fixed-point chapters) |
| 6 | 32-bit millisecond counter wrap in a timeout comparison (`now > deadline`) | wrap occurs at ~49.7 days; the scenario starts the firmware's notion of time near the wrap through an injected offset command | console values after hidden offset | Classic: "Embedded systems timer wraparound" (Memfault Interrupt blog: https://interrupt.memfault.com) |
| 7 | Flash settings store (NVS or littlefs) that corrupts on power loss mid-write; must pick the last valid record | write order, CRC, erase-before-write | reset injected during a write window; value reported on reboot | Zephyr NVS docs; Memfault Interrupt posts on flash wear |
| 8 | Event latency: an ISR does heavy work, so a second event's response misses its deadline; fix by deferring to a work queue | must restructure, not tune | (needs pin timing: use `zr-scenario` `pin_edge_deadline` if available) | Zephyr workqueue docs |
| 9 | Code size limit: a feature must fit a flash budget on stm32f072b_disco (128 KB) with logging needed | Kconfig choices (`CONFIG_LOG_MODE_MINIMAL`, printf variants) | `flash_max`, plus functional checks | Zephyr Kconfig reference |
| 10 | Unit conversion from a sensor (LIS2DW12 on I2C) with the scale set by a register the starter forgets after a reset | datasheet scale vs default | sensor property set by the scenario; reported mg value | ST LIS2DW12 datasheet; Renode sensor models |

## Sources for more
- Zephyr issues labelled bug, especially kernel/timer, drivers/serial, drivers/flash: https://github.com/zephyrproject-rtos/zephyr/issues?q=label%3Abug
- Renode issues (what is NOT modelled, to avoid): https://github.com/renode/renode/issues
- Memfault Interrupt blog (real firmware failures, written by practitioners): https://interrupt.memfault.com/blog
- ST errata sheets for STM32F767, F407, F072; Nordic nRF52840 errata (https://docs.nordicsemi.com). Use for ideas only if Renode models the behaviour (most errata are not modelled).
- Elecia White, *Making Embedded Systems* (2nd ed.); Jack Ganssle's articles.
