# ZeeRicks1 architecture and build sequence

> **Main design changed:** TASKER-AGENT.md replaces the fixed pipeline described here.

> **Testing and handover:** VERIFICATION.md and AUTHORING-QUALITY.md replace anything here about testing or submitting. The team runs tasks online by hand; ZeeRicks1 runs no model trials.

## OpenCode foundation

OpenCode documents a client/server separation across terminal and other interfaces, a typed SDK with session/event support and server plugins that register tools, agents and commands. The inspected dev package.json points at packages/cli/src/index.ts for development and names core, server, protocol and CLI in lint targets. It is a Bun/TypeScript workspace with OpenTUI and Solid dependencies. Trace the exact pinned revision before editing. Upstream paths and startup behavior may change.

```bash
git clone https://github.com/anomalyco/opencode.git ../OpenCode-reference
git -C ../OpenCode-reference rev-parse HEAD
git clone --no-hardlinks ../OpenCode-reference ../ZeeRicks1
git -C ../ZeeRicks1 switch -c zeericks1
```

Record the SHA and preserve the MIT notice and applicable dependency notices. Keep the reference clean. Run the repository's documented baseline build and targeted tests using its pinned Bun version and lockfile. Write a short architecture trace linking CLI bootstrap, router/client, TUI views, session loop, prompt assembly, provider selection, tool registry, permission handling, event bus, persistence and headless command. Locate plugin registration and MCP config. Implement the pipeline at those extension points and use one orchestration implementation across TUI and automation.

Rebrand the TUI logo, name, help, package/binary, installer assets and default state/config paths. Expose a `zeericks1` command and ZeeRicks1 title. Scope credentials, telemetry and updater endpoints explicitly so the fork never inherits a release destination accidentally. Exclude desktop/web packaging and unrelated integrations from the first distribution after verifying runtime dependency impact. Keep useful session history, model adapters, streamed tool output, keyboard workflow and noninteractive structured results. Test startup, help, resume, failure exits and headless parity.

Proposed CLI contract for implementation

```text
zeericks1 doctor                       # runner, versions, and the pending/verified marker for each integration
zeericks1 status                       # print status/deferred.json
zeericks1 selftest freecad|jev|research|all   # live checks, see DEFERRED.md
zeericks1 research ingest --manifest sources.json
zeericks1 research query --edition EDITION QUERY
zeericks1 make [--topic TEXT]          # the one command: pick a case, author, check, write submit/TASK/
zeericks1 task revise work/TASK --feedback FILE   # fold in the platform's Verify/Run messages you paste
zeericks1 task author --intake intake.json --out work/TASK   # optional: a case you supply
zeericks1 task verify work/TASK
zeericks1 task export work/TASK --out dist/TASK.zip
zeericks1 task resume work/TASK
```

Treat names as defaults. Provide a task command/panel with artifact paths, live checks, evidence and resume. Validate every transition in code. Record inputs/tool versions, dependency hashes, state transitions, decisions and outputs. Make writes atomic and stages idempotent. Invalidate dependent outputs when an input changes. Separate stage/process failure from engineering failure. Bound retries, costs and tool time. A headless package run must be possible without a TUI login session.

## Runtime boundaries

| Process | Access |
|---|---|
| Authoring coordinator | Approved engineering intake, source index, author model, Jev when permitted and FreeCAD authoring tools |
| Independent auditor | Public package first, then approved private evidence, reference artifacts and check reports |
| Candidate | Prompt, handouts and offline pinned toolchain, fresh sandbox per attempt |
| Grader | Submitted artifact read-only, private measurement fixtures and verifier, no model/API/network or candidate script execution |
| Exporter | Verified allowlist of output paths and manifests, no external upload by default |

FreeCAD authoring uses isolated jobs with per-run input/output directories, argument arrays, a timeout, bounded logs and validated artifacts. Probe the chosen freecadcmd invocation using a real macro save/reopen check, and keep the CAD source as Python. Use `Part` or FreeCAD import APIs for B-reps and STEP round trips. Record Python and FreeCAD versions, units, transforms and tolerances. Test in the pinned image or mark compatibility unverified. The public FreeCAD MCP candidate is community-maintained. Audit and pin a revision, keep it local, and expose only needed operations. Treat general Python execution as code execution. The CLI runner must pass without the MCP.

## Jev integration

Jev is the TypeSafe decision model. The documented API takes state and typed questions. Use it inside the OpenCode-based coordinator for narrow, advisory decisions, such as source relevance and whether an intake omission needs review. Use Choice, Noul and ordered Score where appropriate. Deterministic code owns stage transitions, authorization, scoring and artifacts. Claude or another configured generation model writes text and code.

Start from the official quickstart. Its Python path uses typesafe-sdk, TypeSafeClient.system_one and TYPESAFE_API_KEY. A TypeScript or REST adapter is appropriate in the Bun fork after validating the documented interface against a pinned SDK. Pin an explicit accessible model ID for repeatable recorded evaluations. Validate payload and response schema, ID mapping and value ranges, and document latency/error behavior. Test with recorded responses and a live synthetic request when credentials are supplied. Cache decision evidence keyed by approved input hashes and adapter/model version. Route uncertainty, outages and absent credentials to explicit review states. Keep an offline fixture runner for deterministic tests. Send Jev only the passages a decision needs, and never secrets or API keys.

Sources

- [OpenCode build surfaces](https://opencode.ai/docs/build) · [SDK](https://opencode.ai/docs/build/sdk/) · [upstream package manifest](https://raw.githubusercontent.com/anomalyco/opencode/dev/package.json) · [license](https://github.com/anomalyco/opencode/blob/dev/LICENSE)
- [TypeSafe introduction](https://docs.typesafe.ai/introduction) · [quickstart and SDK examples](https://docs.typesafe.ai/introduction/quickstart) · [confidence](https://docs.typesafe.ai/confidence) · [retrieval reranking](https://docs.typesafe.ai/cookbooks/rerank_typesafe)
- [FreeCAD 1.1.4 release](https://github.com/FreeCAD/FreeCAD/releases/tag/1.1.4) · [macro documentation](https://github.com/FreeCAD/FreeCAD-documentation/blob/main/wiki/Macros.md) · [headless MCP candidate](https://github.com/pitbuild/freecad-mcp-headless)

## The one-command flow: `zeericks1 make`

The operator types `make a task` in the TUI, or runs the command. Nothing else is asked. The output is `submit/<task-id>/`, laid out in platform screen order (see provide-checklist.md section D). The platform's Verify and Run happen online and are not repeated locally.

| Stage | What happens | Vector DB | Jev | FreeCAD |
|---|---|---|---|---|
| 1 Propose | Search rule cards for rules that are silent, observable, independently sourced and derivable offline (research.md, "Turning books into tasks"). Drop anything on the excluded list | `rule_search` for cards, `research_search` for context | Rank candidates and flag overlap with the excluded examples | none |
| 2 Ground | Fix the deciding step, the plausible wrong design and the numbers. Fetch exact evidence for each | Exact clause and table fetch, a second handbook source, edition filter | Score each source's relevance. Flag a conflict or a missing authoritative clause | none |
| 3 Invent part | Create mating parts and data sheets from the case | none | none | Build and inspect through the MCP, then freeze as scripts |
| 4 Author | Write gold.py, grade.py, report.py, naive_a, naive_b, steps.md | Pull tolerances and table values by exact lookup | none | Run the scripts with `freecadcmd` |
| 5 Quality review | Critique the brief and the grader as an outside engineer would | Re-check every scored number against its source | Classify: does the prompt hint at the clause? Is the deciding step derivable offline? Is each mistake realistic? | none |
| 6 Lean gate | Local sanity only, see below | none | none | `freecadcmd` |
| 7 Export | Write `submit/<task-id>/` with the upload map | Attach citations to steps.md | none | none |

Authoring has internet access (hosted index, Jev, model APIs). The candidate's box and the grader have none, so everything they need is baked into the handouts and the grader files. An optional `--review-card` flag pauses after stage 2 and shows a one-page case card (deciding step, source and edition, likely mistake, why it is derivable offline) for the operator to approve. It is off by default.

Deterministic code owns every stage transition, accept decision and artifact write. Jev is advisory. The generation model writes prose and CAD code.

### Where each integration lives in the code

- **Vector DB:** a hosted store (Qdrant Cloud) behind three tools registered with OpenCode's tool registry, `research_search`, `rule_search` and `research_fetch`. All stages call these. Nothing else reads the index. Collections and filters are in research.md. Keys come from the environment.
- **Jev:** one adapter module behind a small interface (`choice`, `score`, `rank`). Stages 1, 2 and 5 call it. If it is unavailable, those stages fall back to a deterministic or generation-model path and record that Jev was skipped.
- **FreeCAD:** a runner module using `freecadcmd` with argument arrays and timeouts. A config setting `freecad_runner` (`docker` or `local`) selects it. `docker` runs the command inside the public `ghcr.io/talentrator/dop-desktop:freecad-1.1` image and is the default. `local` uses an installed FreeCAD 1.1.4. If the setting is absent, detect Docker first, then local `freecadcmd`, and otherwise stop with an install message. The rest of the code calls one `run_freecad(script, args, timeout)` function and never knows which runner is behind it. The doctor command reports the runner, the FreeCAD version and, for Docker, the image digest. The FreeCAD MCP is an optional add-on for stage 3 only, for interactive building and inspection. Everything the MCP builds must be frozen into a script, because the exported package and the grader use scripts, never the MCP.

### Where the time goes

Spend the effort on the task, not on re-testing what the platform tests. Stages 1, 2 and 5 are the ones that decide whether the task is accepted. Stage 6 stays small.

**Lean gate (local, minutes):**
1. gold.py runs under `freecadcmd` and the grader scores it 1.00.
2. naive_a and naive_b score below 1.00 and fail only the checks steps.md names for them.
3. One full grade finishes under 15 minutes.
4. The agent-visible folder holds only the prompt and the handouts.
5. A missing or empty `/app/part.FCStd` scores 0.

**Left to the platform:** Verify (SOUND), the Kimi and Opus runs, and the reviewer. The harness does not run proxy model attempts, does not rebuild the image, and does not run a large boundary matrix. If the platform's Verify or Run reports a problem, the operator pastes the message into a file and runs `task revise`.
