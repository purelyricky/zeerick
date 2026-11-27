---
description: "Convert and index your books"
agent: zeericks1
---

Bring the library up to date. Check that `sources.json` exists and that each listed file exists; if not, say what is missing and stop.

Run these once each and show the output:

    __RUN__ books convert $ARGUMENTS
    __RUN__ research ingest $ARGUMENTS

Report: books converted and indexed, passages, how many carry a flag (their numbers need a page check before they can be scored), and anything skipped. Unchanged books are not uploaded again. Rule cards are read later, per topic, by `make`.
