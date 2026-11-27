---
description: "Live check: freecad, jev, research, make or all"
agent: zeericks1
---

Target: $ARGUMENTS

If no target was given, ask which one with the question tool: freecad, jev, research, make or all.

Run, once, and show the output: `node "C:/Users/Window/Downloads/ZeeRicks1-handoff/ZeeRicks1/packages/cli/bin/zeericks1.cjs" selftest <target>`

This is the only thing that can turn a marker in `status/deferred.json` to verified. Report each marker's result as the command printed it. A marker that stays pending or fails keeps its message; say what the operator must provide (see `/ready`). Never edit the status file and never describe a pending integration as passing.
