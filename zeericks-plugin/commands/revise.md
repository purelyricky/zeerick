---
description: Revise a Hashlist task from platform feedback (review text, Verify or Run result)
argument-hint: <task-id or old submit folder> then the review text
---
Use the `hashlist-task` skill to revise a task from this feedback: `$ARGUMENTS`.

Follow the skill's reference/REVISE.md. The tool is `python3 "${CLAUDE_PLUGIN_ROOT}/skills/hashlist-task/scripts/zr.py"`, run from the current folder. Confirm which task the feedback is about if the ID and the text disagree. Import an old submit folder first with `zr import <folder>`. Save the review to a file and run `zr revise <id> --review <file>`.
