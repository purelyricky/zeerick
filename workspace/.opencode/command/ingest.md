---
description: "Convert and index your books"
agent: zeericks1
---

Bring the library up to date. Check that `sources.json` exists and that each listed file exists; if not, say what is missing and stop.

Run these once each and show the output:

    node "C:/Users/Window/Downloads/ZeeRicks1-handoff/ZeeRicks1/packages/cli/bin/zeericks1.cjs" books convert $ARGUMENTS
    node "C:/Users/Window/Downloads/ZeeRicks1-handoff/ZeeRicks1/packages/cli/bin/zeericks1.cjs" research ingest $ARGUMENTS

Report: books converted and indexed, passages, how many carry a flag (their numbers need a page check before they can be scored), and anything skipped. Unchanged books are not uploaded again. Rule cards are read later, per topic, by `make`.
