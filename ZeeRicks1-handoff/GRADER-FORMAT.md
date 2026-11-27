# What `report.py` writes: taken from the platform's own runner

Source: `zephyr-renode-v2/opt/bin/zr-scenario` and `opt/RUNNER.md` in github.com/Talentrator/dop-docker-images (written for a simulated-board brief, not for our six). Read 2026-11-26.

## `/out/reward.json`
```json
{
  "reward": 0.0,
  "strict_pass": false,
  "counters": {},
  "failure_category": "tests_failed",
  "flags": [],
  "info": {
    "checks": ["name_a", "name_b"],
    "failed": ["name_b"],
    "details": {"name_b": "what was measured"}
  }
}
```
- `info.checks` and `info.failed` are lists of **names**. Scored steps refer to these names.
- `failure_category` is a top-level field. For CAD use the brief's values (`wrong_answer`, `no_answer_file`, `build_failed`, ...).
- A broken grader writes no file and exits non-zero.

## Grading principles the platform's staff apply to firmware
- Check what the hardware did. Text on the console counts only for values that depend on an input hidden from the solver. "Prints ALERT" must never score.
- A console check names that hidden input. A "no match" check is paired with a check that something was printed.
- Every check is proven with a firmware that passes it and one that fails only it.
- The grader builds as an unprivileged user who cannot read the checks.

## Still unknown
The bench brief: how the five real-board graders receive the serial text, how input is typed, timeouts. Firmware: the verifier is written against a saved transcript file (`/app/serial.log`), keeps that reading step in one small function, and the package is marked `verifier_input: assumed` until a Verify result confirms or corrects it.
