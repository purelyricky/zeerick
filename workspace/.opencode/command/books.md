---
description: "Add books and index them [file or folder] [domain]"
agent: zeericks1
---

Add books to the library. The words after the command are: $ARGUMENTS

First show what is already there: `node "C:/Users/Window/Downloads/ZeeRicks1-handoff/ZeeRicks1/packages/cli/bin/zeericks1.cjs" books list`

If the operator named a file or folder, add it: `node "C:/Users/Window/Downloads/ZeeRicks1-handoff/ZeeRicks1/packages/cli/bin/zeericks1.cjs" books add <path> --domain <domain>`. The domain says which kind of work the book serves (`cad` is the current one; a new kind of work, such as Arduino or C firmware, gets its own name so its books never mix with these). If no domain was named, ask for it. The new entry in `sources.json` has placeholder title, authors, publisher, edition, date, authority and language: read the book's first pages (after converting) or ask the operator, and fill them in. Never guess an edition.

Then, for that domain: `node "C:/Users/Window/Downloads/ZeeRicks1-handoff/ZeeRicks1/packages/cli/bin/zeericks1.cjs" books convert --domain <domain>` and `node "C:/Users/Window/Downloads/ZeeRicks1-handoff/ZeeRicks1/packages/cli/bin/zeericks1.cjs" research ingest --domain <domain>`. Report what was converted and indexed, and anything skipped. Conversion takes about a second a page; run it once and wait.

With no arguments, just report the list and say how to add a book.
