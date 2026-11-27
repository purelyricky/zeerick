# Why ZeeRicks1 spent a million tokens per idea, and what ZeeRicks2 changes

Written 27 November 2026 from the ZeeRicks1 code (`ZeeRicks1/packages/zeericks1/src`, about 6,800 lines), the run review `REVIEW-2026-11-26.md`, the critique in `zeerick-task-review/SYSTEM-CRITIQUE.md`, the platform results in `workspace/lessons/cad-freecad.md`, and the platform review of the pulley-keeper task.

## How Claude Code, OpenCode and Codex stay cheap
They are one loop: one model, one conversation, a shell, an editor, small tool results, an instruction file read once (`CLAUDE.md` / `AGENTS.md`), prompt caching of that stable prefix. The model decides what to read and when to stop. There is no second model judging the first, no stage that re-sends everything, no retrieval system that pastes 10,000 characters per query.

## What ZeeRicks1 did instead
| Cost driver (measured or read in code) | Effect |
|---|---|
| A fork of OpenCode (82 MB) wrapped in a 6,800-line TypeScript pipeline | every behaviour is a pipeline stage; each stage is a fresh agent session that re-reads the brief, the kit and the notebook (brief and starter files were re-read 92 times across sessions) |
| Idea stage: session → free check → mend session → judge call → revise session → judge again, up to `max_ideas` | about 1.4 M tokens on idea-only runs with nothing built |
| Library search over a vector database | 28 searches returned 295k characters (about 10k each): half of all tool output |
| Review: blind reader, domain checker, grader attacker, judge, each a separate call, every comment blocking | 13, then 19, then 17 blocking comments; repairs never converged; one repair broke a working task |
| Repair sessions with a fresh step budget each, `task resume` resetting budgets | the cap was never a spending limit |
| The model was asked to choose among 8 ideas "early" yet a judge scored the card afterwards | ideas.json was written after gold.py: the tournament was theatre |
| Graders written from nothing per task | most review comments were grader defects |

And the tasks still failed online for reasons none of that machinery looked at: **the prompt gave away the values the grader measured** (cad-1: 10/10; pulley keeper: 5/5 at 1.0), and **a STEP handout had no geometry**. Both are mechanical facts a 50-line check finds for free.

## What ZeeRicks2 is
- **No fork, no pipeline.** Stock Claude Code or OpenCode, pointed at `AGENTS.md`. One session per task. The operator types `/new renode` or `/revise <id>`.
- **Code does what code is good at, for free** (`tools/zr.py`, standard-library Python): scaffold from a tested kit, lint (giveaway numbers from `meta/derived.json`, STEP solids, forbidden words, naive count, first-line comments, report.py contract, type rules, `<FILL>`/TODO left over), pack per builder screen, store reviews with version history, keep the idea ledger and lessons.
- **The model does what only it can**: choose a real failure, compute the correct answer, write the files. Guided by a short playbook per type (method, "making it harder", grader rules) and a curated seed list with sources — instead of a vector search over books.
- **No model grades anything locally.** No idea judge, no reviewers, no difficulty probe. The platform's Verify and Run are the test, and their results come back through `zr revise` and `zr lesson`, so the next task starts from what the platform actually said.
- **Kits carry the hard parts**: reward writer; CAD Boolean-zone geometry checks; a Renode scenario runner; a board `read_serial()` that reports where it found the serial text, so the first Verify answers the open question instead of scoring 0.00; an SDC grader that compares slack on planned paths with the reference (any valid SDC passes); a CalculiX grader that re-runs the solver's decks, accepts any units and rejects typed-in numbers (tested end to end with the real solver).

## Expected cost of one task
Reading: about 8k words (RULES, BRIEF, PLAYBOOK, SEEDS) once. Building: the files of one task plus build/run output piped through `tail`. A rough working budget is 150–400k tokens including cache reads, versus 1–3 M for ZeeRicks1. This is an estimate, not a measurement: record the session's token count for the first task of each type in `lessons/<type>.md`.

## The old review's items, and where each went
| REVIEW-2026-11-26 item | ZeeRicks2 |
|---|---|
| 1 idea judged last | no judge; the idea is checked by the playbook's self-check and, mechanically, by `derived.json` (≥ 3 independent derived values, none printed) |
| 2 nothing abandons a bad idea | AGENTS.md: drop an idea that fails its own self-check, no polishing |
| 3 idea tournament theatre | three candidates with objections in IDEA.md, chosen before gold |
| 4 unproven review comments | no review comments; only the platform's |
| 5 stale approvals | no approvals |
| 6 agent owns its tests | the grader kits and `zr check` live outside the task; the platform's Verify is the judge |
| 7 graders from nothing | kits with tested measuring code |
| 8 budget not a limit | one session; token discipline rules; the agent's own limits |
| 9 search floods context | no vector search; curated seeds; at most 3 targeted fetches |
| 10 budget not visible | one session, no hidden stages |
| 11 author = reviewer | no local reviewer |
| 13 topic choice | seeds chosen for static geometry (CAD) or what Renode models |

## Update after the 27 November CAD handoff
- The tasks that met the bar (cad-7: Kimi 0/5, Opus 2/5; cad-1 harder: Kimi 1/5, Opus 4/5) were made by one model freehand in Claude Code with the plugin's library tools and a checker. The judged pipelines (ZeeRicks1 `make`, plugin v0.3 `make-cad`) produced none: idea refusals over the "second source" bar ended several runs, and step caps cut sessions mid-edit. So the operator's impression "the plugin performs better" is really "one Claude session with good tools performs better"; v1.0 of the plugin and the skill are built around exactly that.
- Added from the handoff: the beliefs model (`zr beliefs`), STEP export with `exportStep` and read-back, faster graders (cheap rejection before exact Booleans), graders that search the solver's free choices, per-model result recording (`zr result`), import of hand-built packages, and the lessons in `lessons/cad.md`.
- Still open: a controlled comparison (same model, same topics, 5 tasks per arm) and per-check failure data from the platform.
