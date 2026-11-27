---
description: Revise a task from a platform review or Verify/Run result
argument-hint: <task-id or old submit folder> then paste the review text
---
Revise the task from this platform feedback: `$ARGUMENTS`.

Follow the "revise <task>" procedure in AGENTS.md. If the first word is a folder that is not under tasks/ (an old ZeeRicks1 submit folder), run `python3 tools/zr.py import <folder>` first and use the new id. Save the review text to a file under the scratch folder and pass it with `--review`. Finish with `python3 tools/zr.py pack <id>` and say what changed and why each review point is addressed.
