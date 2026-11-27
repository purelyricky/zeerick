---
description: Record a platform Run for a task (per-model scores) and learn from it
argument-hint: <task-id> <model> <scores...> [what failed]
---
Record this platform result with the `hashlist-task` skill's tool: `$ARGUMENTS`.

Run `python3 "${CLAUDE_PLUGIN_ROOT}/skills/hashlist-task/scripts/zr.py" result <id> --model <model> --scores <comma-separated> [--failed ...] --lesson "<one line>"` from the current folder. Say whether the difficulty bar is met and, if not, what the skill's REVISE.md says to change.
