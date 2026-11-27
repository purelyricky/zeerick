# ZeeRicks1

ZeeRicks1 is an OpenCode fork that makes tasks the way a tasker does. You run `setup` once, then `make <type>`. You get a folder holding what to upload. The team uploads, presses Verify and Run, and tests the task online. ZeeRicks1 never contacts the platform and runs no trials against the target models. Every package is labelled AI-authored.

Types: `cad-freecad`, `nano-matter`, `psoc6-ai`, `uno-q`, `nucleo-h503rb`, `xg24-devkit`.

Everything lives in `packages/zeericks1` (`@zeericks1/core`).

## Run it

From the workspace folder (`Z` = `node <repo>/packages/cli/bin/zeericks1.cjs`):

```text
Z init .             once per workspace; never overwrites
Z setup              lists every image and document with source and size, asks, fetches, ingests, smoke-tests
Z make nucleo-h503rb [--topic "..."] [--brief-unchanged]
```

## What you get

```text
submit/<type>-<number>-<date>-<time>/      cad, nano, psoc, uno, nucleo, xg24
  READ-ME-DO-NOT-UPLOAD.txt    what to put where (carries the AI-authored label); the only file you do not submit
  3-task-files/                3-hooks/ if used
  4-prompt/                    title.txt, PROMPT.md, CONTEXT.md
  5.1-steps/                   paste-one-step-per-line.txt, steps.md
  5.2-correct-answer/          gold.py
  5.3-common-mistakes/
  5.4-verifier/
```

Nothing else is put there, and no uploaded file may mention ZeeRicks or its tooling (export refuses). `work/<task>/record/` holds `CHECK.md`, `form.json` (including the optional scored steps), `HANDOFF.md`, `task.json`, evidence and `manifest.json`.

## What `make` does

1. **Files are kept.** Only with `cleanup: true` in `zeericks1.json` are unfinished earlier runs deleted (ideas noted first) and finished ones trimmed. `submit/` is never touched.
2. **Prerequisites**, before any model call: Docker, the type's image at the pinned digest, a model; CAD also needs the library and a design standard; firmware boards run their smoke test once per image.
3. **Idea check** (`idea_review`, on, CAD, with `model_review` off): the tasker writes an idea card with a calculation chain of at least three dependent steps, and one review reads it. It refuses ideas solved by following the prompt, or resting on one known design rule. Up to `max_ideas`; if all are refused, **nothing is built**. The idea must come with a script computing its chain. A refused idea whose core holds is mended once (`revise_steps` 8) instead of replaced. Earlier tasks' refusal reasons go into the idea message, and no new idea starts past `idea_tokens` (1,000,000).
4. **One tasker session** makes the whole task at a desk: the box, the library, the web. It is told to compare at least eight ideas and to reread its work as solver, engineer and cheat.
5. **Checks and rehearsal** (no model calls). Failures go back to a repair session, up to `max_repairs`.
6. **Improve** (`improve`, on): four fresh-context reviews, then one session to fix what is right in them. It never blocks the hand-over. If the change stops the task building or running, the previous version is handed over. The fix is not re-reviewed; the concerns raised are in `CHECK.md`.
7. **Export.**

With `model_review: true` an idea judge and the four reviews gate the hand-over instead (costs more; a fault of the idea drops it). Off by default.

### What the local checks prove, and do not

| | CAD | Firmware |
|---|---|---|
| Scripts run as uploaded, offline, from the platform's paths | yes | yes |
| Platform's grader image build | yes, its own lines: `gold.py` with no handouts writes part, scene and rules | **not seen** |
| Builds | FreeCAD part | starter, gold and each wrong with the board's own build command |
| Grader | gold 1.00 twice, each wrong fails exactly its checks, a different design passes, missing, broken and faked answers score 0 | on serial transcripts the tasker wrote (**synthetic**): gold 1.00, wrongs fail their checks, a print-the-answer fake fails |
| Behaviour on hardware | not applicable | **never run** |
| How the platform feeds the grader | assumed `python3 report.py` | also **assumed**: serial text at `/app/serial.log` |

Nothing local proves a task is a good one. The team's Verify and Run do.

Format rules that block: required builder fields and no placeholders; handout layout; no private file names in public text; the prompt asks for the answer paths; CAD standard and numbers quoted literally from the library; firmware code that writes option bytes, protection or fuses; Python that parses and imports no network module.

### The tasker's reach

All permissions are denied, then these allowed: the desk tools (`box_run`, `box_write`, `box_read`, `box_list`, `rehearse`, `rank_ideas`, `idea_ledger`, `research_*`, `rule_search`), `websearch`, `webfetch` (platform and local addresses denied). No host shell or files, no keys, no check code. The agent definition is written outside every workspace. The session runs on the background service once the desk reports connected.

### Budget

`limits`: `idea_steps` 16, `max_ideas` 3, `agent_steps` 50, `repair_steps` 15, `improve_steps` 30, `max_repairs` 2, `max_model_calls` 130, `max_minutes` 75 (inside sessions), `max_tokens` 3,500,000. `max_tokens` is one ceiling per task over every call, kept across resumes; a session reaching it is interrupted on the server.

## Afterwards

```text
Z task check TASK                      after editing files in submit/TASK: rebuild and rerun the checks
Z task result TASK --file F [--state verified-online|run-online|passed|rejected --by NAME] [--lesson TEXT]
Z task revise TASK                     repair from the recorded result (spends model calls)
Z task resume TASK                     continue a stopped task
Z task export TASK --out dist/T.zip
Z library list | show TASK
Z doctor [--type T] | status | types
Z selftest freecad|jev|research|make|all
Z books add|convert|list               Z research ingest|cards|query|check|spot-check|serve
```

Exit codes: `0` ok, `1` failure, `2` blocked, `3` not finished, `4` waiting for your yes.

## Types and library

`packages/zeericks1/types/<id>/`: `type.json` (image digest, limits, build command), `brief.md`, `box.md`, `return-form.json`, `kit/`, `downloads.json`; shared files in `types/_shared/`. All ship with the studio.

The library (Pinecone index `zeericks1`) holds the operator's mechanical books and the NASA and ECSS fastener standards. **No firmware vendor documents are in it**: firmware taskers work from the SDK in the box and the web, and numbers they take from documents are recorded as unverified.

Jev is advisory only. The `freecad` selftest fails unless the image digest is the platform's.

## Run, and not run

As of 2026-11-26, on the development machine.

**Run**

| What | Result |
|---|---|
| `setup` | Listed, asked, fetched, hashed, converted, ingested; selftests freecad, jev, research `verified` |
| Rehearsal in all six real images, on labelled fixture packages | All pass; the five boards compile starter, correct and wrong projects with the board's own command |
| `make cad-freecad` | Produced `submit/cad-1-20261126-2225` (50 model calls, 1.7M tokens). It builds and runs. **Judged weak**: the prompt gives the deciding point away, no design freedom, point-sampled grader, irrelevant second source. The improving session broke the build and was discarded |
| `make nucleo-h503rb` | First package withdrawn: its grader assumed the bench writes command echoes. Second, `submit/nucleo-2-20261126-2229` (38 calls, 0.6M tokens), builds and passes; **likely too easy**. Two phrases about offline testing were removed by hand, then `task check` passed |
| `task check` | Run on real packages |
| Platform Verify (operator, 2026-11-26) | `cad-1` failed to build: `gold.py` wrote no `scene.FCStd` or `rules.json`. The studio had not rehearsed that step. Fixed in the package and in the rehearsal, which now reproduces the platform's error; Re-run in the builder 2026-11-26: SOUND (gold 1.00, naive_a 0.50, naive_b 0.75) |
| Platform Run (operator, 2026-11-27) | `cad-1`: 10 of 10 runs scored 1.00 (kimi-k3.1-pro, claude-opus-5.5). **Far too easy**: the prompt listed what the grader measured. The authoring guidance now forbids that; whether new tasks are hard enough is **unproven** |
| `make cad-freecad` with the idea check (2026-11-27) | `submit/cad-2-20261127-0004` (76 model calls). Builds and passes the rehearsal. The idea check refused both ideas and the second was built. **Likely still too easy** (a locking pin hole in a rotating pivot bolt, with the cotter pin listed in the inventory); the self-review estimated 30% acceptance. Not verified or run on the platform |
| `make cad-freecad` with the chain rule (2026-11-27) | `cad-3`: three ideas refused, nothing built, 1.37M tokens. The changes that followed (mending, cap, carried refusals) are tested with doubles only |
| Platform Verify and Run, redesigned `cad-2` (2026-11-27) | Verify SOUND. Kimi passed fully 4 of 5, Opus 4 of 5; **still too easy**. Now required: three independent judgement calls on the idea card, and three extra valid designs in the rehearsal (tested with doubles only) |
| Platform Verify, `nucleo-2` (2026-11-26) | **Failed**: correct and wrong both 0.00. The grader's guess about where serial text arrives is the likely cause (inferred) |
| Session interrupt at the token ceiling | Run live: one of five requested calls ran |

**NOT RUN**: `make` for `nano-matter`, `psoc6-ai`, `uno-q`, `xg24-devkit`; `task result`, `task revise`, `task resume`, `task export`; `selftest make`; `model_review` since the loop changed; the slash commands in the TUI; anything on hardware; the platform's Verify and Run.

**Known weak points**
- The idea check is one model's opinion. Only the platform's runs show whether a task is hard enough.
- The improving session's result is not re-reviewed.
- A grader's assumptions about the platform can still be wrong: how serial text reaches it is unknown.

## Tests

```text
cd packages/zeericks1 && bun test --timeout 90000      test doubles
cd packages/cli && bun run typecheck:tsc
python test/real-box/firmware.py && bun test/real-box/run.ts test/real-box/fw/<type> <scratch> <type>
bun test/real-box/run.ts test/real-box/sleeve <scratch>
```

## Provenance and fork notes

Upstream: `github.com/anomalyco/opencode`, commit `2b296cabc843fb76e7d65c53e10ce29833630aa1` (2026-11-25), MIT, licence unchanged; branch `zeericks1`; see `UPSTREAM.md`. Retrieval ideas ported from Onyx (MIT): `packages/zeericks1/NOTICE-onyx.md`.

| Concern | Where in the fork |
|---|---|
| CLI commands | `packages/cli/src/commands/commands.ts`, handlers in `handlers/zeericks1/` |
| Agent loop, permissions, MCP | `packages/core/src` (`session/`, `permission/`, `mcp/`, `config/plugin/`) |
| State, config and cache folders | `zeericks1`, so the fork never touches an OpenCode profile |

Update check and installer endpoints are disabled; telemetry only if you set `OTEL_EXPORTER_OTLP_ENDPOINT`. Internal package names (`@opencode/*`) are unchanged. `init` never overwrites workspace files: after template changes, delete the ones you want refreshed and run it again; keep `zeericks1.json` (your key-file and store settings).
