---
description: "Repair a task from the platform's message [task] [file]"
agent: zeericks1
---

Arguments: $ARGUMENTS (a task id, then optionally a file holding the platform's message).

If no file was named, ask the operator to paste the Verify or Run message and save it unchanged to `work/<id>/pasted.txt`. Then, once each:

    __RUN__ task result <id> --file <file>
    __RUN__ task revise <id>

Add `--state verified-online|run-online|passed|rejected --by NAME` to the first only if the operator says who ran it and what happened. `task revise` spends model calls: say so before running it. Report the outcome as for `/make`.
