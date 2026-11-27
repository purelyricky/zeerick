---
description: "A person checks 20 rule cards against their pages"
agent: zeericks1
---

!`node "C:/Users/Window/Downloads/ZeeRicks1-handoff/ZeeRicks1/packages/cli/bin/zeericks1.cjs" research spot-check`

Tell the operator the path of the HTML sheet in the first line: it shows each card beside its printed page. If they prefer to go through them here, walk them through one by one. Record only what they judged: `node "C:/Users/Window/Downloads/ZeeRicks1-handoff/ZeeRicks1/packages/cli/bin/zeericks1.cjs" research spot-check --record <checked> <wrong>`, and `node "C:/Users/Window/Downloads/ZeeRicks1-handoff/ZeeRicks1/packages/cli/bin/zeericks1.cjs" research check <card-id>` for a card they confirm. Never judge a card for them under their name. If `index/spot-check.json` says a model did the last check, tell them.
