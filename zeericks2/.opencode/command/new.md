---
description: Author one new task of a type, end to end, and pack it for upload
argument-hint: <cad|renode|board|sdc|calculix> [--board nucleo|unoq|nano-matter|xg24|psoc6]
---
Make one new task: `$ARGUMENTS`.

Follow the "new <type>" procedure in AGENTS.md exactly, in this single session, without sub-agents and without any model-based grading. Start with `python3 tools/zr.py new $ARGUMENTS`. If no type was given, run `python3 tools/zr.py types` and take `renode` (best effort-to-pay ratio), or `board --board nucleo` if the Renode kit is marked blocked in lessons. Finish with `python3 tools/zr.py pack <id>` and a five-line report: path, idea, derived values, what each wrong answer fails, what is unproven.
