---
name: setup
description: Prepare or check a ZeeRicks workspace for the plugin - Docker, task images, public design standards, the book library. Use when studio_status reports something missing or the user asks to set ZeeRicks up.
---

# Setup

1. `studio_status` shows what is already there. If it is all ready, say so and stop.
2. The command-line studio is bundled: `bun "${CLAUDE_PLUGIN_ROOT}/core/src/cli.ts" <command>`, run from the workspace folder.
3. New workspace only: `... init .` (it never overwrites).
4. `... setup` lists every image and document with source and size and asks before fetching. Show the user that list and get their yes before running it with `--yes`. Needs Docker, Python and `uv`.
5. `... doctor` reports what is still missing.

Keys are optional (`PINECONE_API_KEY`, `TYPESAFE_API_KEY`, or a key file named in `zeericks1.json`). Never print, copy or write a key anywhere. Without Pinecone the library uses a local index.

Not tested from the plugin: the command-line setup reads rule cards with a model through a ZeeRicks sign-in. If that step fails, report it; the books stay searchable.
