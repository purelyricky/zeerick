---
description: "Zip a finished task [task]"
agent: zeericks1
---

Task: $ARGUMENTS (a task name; if none was given, the newest folder in `submit/`).

Run, once, and show the output: `node "C:/Users/Window/Downloads/ZeeRicks1-handoff/ZeeRicks1/packages/cli/bin/zeericks1.cjs" task export <task> --out dist/<task>.zip`

It refuses fixture runs and packages that failed `task check`: report the refusal as printed.
