---
description: "Author a new task [type] [--topic ...]"
agent: zeericks1
---

Run the studio once, with the shell tool, and show its output verbatim. The words after the command are: $ARGUMENTS

    node "C:/Users/Window/Downloads/ZeeRicks1-handoff/ZeeRicks1/packages/cli/bin/zeericks1.cjs" make $ARGUMENTS

With no words, it makes a cad-freecad task. Let it finish and never start a second one meanwhile. Add `--brief-unchanged` only if the operator has told you they read the brief on the platform and it is unchanged. Do no authoring yourself.

Report by exit code:
- 0: the `submit/<task>/` folder, the model calls spent, and what its `READ-ME-DO-NOT-UPLOAD.txt` says to put where.
- 2 (blocked): each missing item as printed. Suggest `/setup` or `/ready`.
- 3: where and why it stopped, from `work/<task>/CHECK.md`. `zeericks1 task resume <task>` continues (their money: ask first).
- 1: the message.

A package under `fixture-out/` came from test doubles: never call it uploadable. Verify, Run and Submit are the operator's.
