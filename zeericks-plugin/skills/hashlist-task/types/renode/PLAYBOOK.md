# Renode playbook: how an embedded engineer makes a task that spreads scores

## The method
1. **Pick a seed** from SEEDS.md that Renode models faithfully (console, GPIO via Monitor, ADC `FeedSample`, sensor properties, timers, watchdog, flash size). Avoid what it does not model (cycles, bus timing, I2C NACK on F7, UART overrun, F4 button IRQ).
2. **Write the starter** (`project/`): working firmware a team really ships, with the defect in it, about 150–500 lines across a few files. It must pass the easy, visible case.
3. **Write gold** (`references/gold.py` writes the fixed files into `/app/project`). The fix touches real Zephyr API decisions (timeouts, work queues, ISR vs thread, atomic access, k_timer vs k_sleep, absolute vs relative time, flash erase granularity).
4. **Hidden scenarios** (`verifier/scenarios/*.json`, at least 3): the same behaviour under inputs the solver never saw — different numbers, burst sizes, timings, sensor traces. A solver who tunes to the visible example (put one in `task/` as `scenario_example.json`) must fail. Each check's value depends on the hidden input.
5. **Naives**: the obvious fix (works in the visible case, fails a stated case: after a reset, under a burst, at a counter wrap, at start-up); a second plausible fix that is half right. Each fails its own checks.
6. **Prompt** last: the field report. Symptom, how often, when, what it must do, the board, where the project is, how to build and run it (`west build`, `zephyr-renode-run`). Every graded rule stated with units (e.g. "report within 50 ms"; "counts every press longer than 20 ms"). Not the cause.

## Making it harder
- **Interacting requirements**: debounce *and* long-press *and* the count survives a watchdog reset. Each a separate check group.
- **Edge cases in time**: 32-bit tick wrap, `k_uptime_get_32` wrap, timer started before the scenario's first event, events at exactly the boundary.
- **Arithmetic under constraint**: fixed-point filter on ADC samples, scaling with overflow at the hidden extreme input, calibration from two hidden points.
- **State across reset**: retained RAM or flash settings; the reset is caused by the scenario (watchdog starve) and the check reads what the firmware reports after reboot.
- **Concurrency**: ISR posts to a work queue; a shared counter updated from ISR and thread; a message queue that drops on full.
- Several independent checks, so a partial fix scores in between.

## Grader rules
- Console checks carry `hidden_input` naming the input the firmware cannot know (`zr check` enforces).
- Margins: time limits with at least 2 ms slack (Renode stamps within about 1 µs, but tick granularity is the firmware's).
- Durations short: total simulated time of all scenarios under about 60 s; give each a wall-clock limit (the runner has 600 s).
- Run your gold and naives through the runner if the image is on this machine (`zr rehearse`, free of model tokens). Otherwise the first Verify is the test: read its per-check details.
