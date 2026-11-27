# Build ZeeRicks1 from OpenCode

You are building ZeeRicks1, a harness where the operator types `make a task` and gets a `submit/<task-id>/` folder ready to upload to the Hashlist task builder (FreeCAD CLI environment). Read these first, in order: DEFERRED.md, README.md, provide-checklist.md, platform.md, architecture.md, research.md, task-contract.md, then prompts/10 and prompts/20 and intake.example.json. Deliver working code, documented commands and short test evidence.

## Target behaviour

`zeericks1 make [--topic TEXT]` runs the seven stages in architecture.md ("The one-command flow") with no further input. It writes the folder described in provide-checklist.md section D, including README-upload.md. It never presses the platform's Verify, Run or Submit and never changes an account.

## Where the three integrations go (fixed by architecture.md)

- **Vector database of books:** hosted Qdrant (QDRANT_URL, QDRANT_API_KEY from the environment), exposed as three OpenCode tools, `research_search`, `rule_search` and `research_fetch`. Stages 1, 2, 4, 5 and 7 use them. Build ingestion from a manifest with edition and locator, and an optional consent reference, a `chunks` collection and a `rules` collection of extracted rule cards, hybrid search with rank fusion, and exact clause and table lookup. Follow research.md, especially "Turning books into tasks". A scored number with no retrieved authoritative source blocks the case.
- **Jev (TypeSafe):** one adapter with `choice`, `score` and `rank`. Read docs.typesafe.ai and verify the real interface first. Used for ranking candidates (stage 1), scoring source relevance (stage 2) and the quality classifier (stage 5: hint in the prompt, derivable offline, realistic mistake). Advisory only. If it cannot be verified or the key is missing, record it as skipped and use a fallback. Never fake a result.
- **FreeCAD:** one `run_freecad(script, args, timeout)` function with a `freecad_runner` config (`docker` default, or `local`, with auto-detection described in architecture.md). Argument arrays, timeouts and bounded logs. `zeericks1 doctor` must report the runner, FreeCAD version and image digest. Used for authoring and grading. The FreeCAD MCP is optional and only for interactive part building in stage 3. Anything built there must be frozen into a script. The CLI path must work with no MCP.

## Build steps

1. Clone anomalyco/opencode to a sibling reference checkout and record the commit and license. Make a second checkout at that commit for ZeeRicks1. Build and smoke-test upstream. Trace one TUI message, one headless run and one MCP tool, and write down the real paths and extension points before you edit.
2. Rebrand the binary, TUI logo, name, help and config and state paths. Keep the same terminal experience, sessions, streamed output and headless mode. Keep the MIT notice. Remove desktop, web and unrelated integrations only after tracing dependencies.
3. Add `make`, `task revise` and `task author` through OpenCode's command, agent and tool interfaces, plus a `make a task` phrase in the TUI that calls the same code. Deterministic code owns transitions and artifacts. Journal every stage. Make writes atomic and stages resumable.
4. Implement the three integrations above.
5. Put your effort into case quality: the proposal, grounding and quality-review stages. Use the quality bar in task-contract.md. Keep the local gate small and fast, as written in architecture.md. Do not build proxy model evaluation, image rebuilds or large boundary matrices. The platform does those.
6. Docker, the Jev key and the book files are not available yet. Follow DEFERRED.md: build every component, test with fakes and labelled synthetic fixtures, write `selftest` and `status`, and set every live marker to `pending`. Make `make` stop cleanly at the first missing capability. Never produce a package from fake geometry and never mark anything `verified` without a passing selftest. Do not check or enforce source rights.
7. Commit locally in small slices. Pin dependencies. No remote push.

## Final report

Give the fork and upstream SHAs, the launch commands, what a `make` run produced (list the `submit/` folder), which integrations are blocked and why, and anything the operator must install or provide.
