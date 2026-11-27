---
description: Author one new Hashlist task end to end and pack it for upload
argument-hint: <cad|renode|board|sdc|calculix> [--board nucleo|unoq|nano-matter|xg24|psoc6]
---
Use the `hashlist-task` skill to make one new task: `$ARGUMENTS`.

Work in the current folder (it is the workspace: tasks/, submit/, ledger/, lessons/). The tool is `python3 "${CLAUDE_PLUGIN_ROOT}/skills/hashlist-task/scripts/zr.py"`. Follow the skill's "New task" section in this one session, without sub-agents and without model-based grading. If the desk server's library tools (`research_search`, `research_read`, `research_page`) are available, use them to quote standards; `studio_status` says whether the library and the FreeCAD box are ready. With no type given, ask which; suggest `cad`, the only type with platform-proven results so far.
