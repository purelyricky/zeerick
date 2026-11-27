# The box: FreeCAD CLI (locked)

- Image: `ghcr.io/talentrator/dop-desktop@sha256:1ca6b6a0ec50bcb9bde404ada88895c3e75a7e8d56bdeed0ccd21be8a9d3674c` (the digest the build screen recorded). Debian 12, FreeCAD 1.1.4 through `freecadcmd`, `python3` 3.11.
- `python3` **cannot** `import FreeCAD`. A Python script that needs FreeCAD must run itself again under `freecadcmd` (see `kit/gold_template.py`).
- Limits: 2 CPU, 4 GiB memory, 8 GiB disk, 200 steps, 30 minutes working time, internet off. Working folder `/app`.
- Handouts appear in `/app/data/task/` (non-text files also in `/app/files/`).
- `freecadcmd` does not treat your script as `__main__`, and does not pass command-line arguments reliably.

## How the platform builds the grader (confirmed by its Verify)
The grader image is built as: your `verifier/` is copied to `/tests/`, `references/gold.py` to `/tests/gold.py`; `/tests/grade.py` and `/tests/report.py` must exist; then `python3 /tests/gold.py` runs **with no handouts** and must write `/app/part.FCStd`, `/app/scene.FCStd` and `/app/rules.json`. They are moved to `/tests/hidden/` as `truth.FCStd`, `scene.FCStd`, `rules.json`. If any is missing, the whole check fails.

## How the studio runs your package (the rehearsal)
Fresh container, network off, no extra environment variables:
1. `task/` files copied to `/app/data/task/`; `hooks/setup.sh` if present; `python3 <somewhere>/gold.py` with working folder `/app`; `hooks/teardown.sh` if present; `/app/part.FCStd` and `/app/part.py` collected.
2. First of all, the platform's grader build above. Then grading in a fresh container holding that `/tests/` and the answer at `/app/part.FCStd`, without handouts: `python3 /tests/report.py` from `/app` must write `/out/reward.json`.

So: find your own files relative to `__file__`, ship in `verifier/` every file the grader needs, and use no environment variables of your own that nobody else sets.

Still an assumption: that grading starts `python3 /tests/report.py`, and how the wrong answers are run.

## `/out/reward.json`
```json
{"reward": 0.5, "strict_pass": false, "counters": {}, "failure_category": "wrong_answer", "flags": [],
 "info": {"checks": ["name_a", "name_b"], "failed": ["name_b"], "details": {"name_b": "measured 4.2 mm, need >= 5.0"}}}
```
`info.checks` and `info.failed` are lists of names. `failure_category` is `null` on a full pass. A broken grader writes no file and exits non-zero.
