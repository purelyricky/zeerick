---
description: "Repair a task from the platform's message [task] [file]"
agent: zeericks1
---

Arguments: $ARGUMENTS (a task id, then optionally a file holding the platform's message).

If no file was named, ask the operator to paste the Verify or Run message and save it unchanged to `work/<id>/pasted.txt`. Then, once each:

    node "C:/Users/Window/Downloads/ZeeRicks1-handoff/ZeeRicks1/packages/cli/bin/zeericks1.cjs" task result <id> --file <file>
    node "C:/Users/Window/Downloads/ZeeRicks1-handoff/ZeeRicks1/packages/cli/bin/zeericks1.cjs" task revise <id>

Add `--state verified-online|run-online|passed|rejected --by NAME` to the first only if the operator says who ran it and what happened. `task revise` spends model calls: say so before running it. Report the outcome as for `/make`.
