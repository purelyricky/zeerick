# ZeeRicks2

Authors Hashlist tasks end to end for an AI-labelled benchmark. The operator picks a task type; the agent picks the idea, builds the task, and leaves a folder per builder screen ready to upload. Platform reviews come back in with one command.

Five task types: `renode` (Zephyr on Renode, $300), `board` (NUCLEO, UNO Q, Nano Matter, xG24, PSoC 6, $150), `sdc` (timing constraints, $500), `calculix` (FEA, $300), `cad` (FreeCAD to a standard, $300).

## Use it
Needs Python 3.9+ and either Claude Code or OpenCode. Docker and the type's image are optional (only for `zr rehearse`).

Open this folder in Claude Code (or OpenCode) and type:

```text
/new renode
/new board --board nucleo
/new cad
/revise cad-001-20261127   (then paste the platform's review)
/revise C:\path\to\old\submit\cad-2-...-004   (an old ZeeRicks1 folder: it is imported first)
```

The result is `submit/<id>-v<version>/` and a zip of it: one folder per builder screen and `READ-ME-DO-NOT-UPLOAD.txt` saying what goes where (answer paths on 5.2 first). Upload, Verify, Run on the platform. Paste what comes back into `/revise`.

Without an agent, the same tool by hand:

```bash
python3 tools/zr.py new calculix
```
```bash
python3 tools/zr.py check calculix-001-20261127
```
```bash
python3 tools/zr.py pack calculix-001-20261127
```

## What is where
| Path | What |
|---|---|
| `AGENTS.md` (`CLAUDE.md` imports it) | the agent's whole procedure: new, revise, token discipline, hard rules |
| `.claude/commands/`, `.opencode/command/` | `/new` and `/revise` |
| `tools/zr.py` | the free half: scaffold, check, selftest, rehearse, bundle, pack, revise, import, ledger, lessons |
| `types/_common/RULES.md` | platform rules every task follows; reward.json format |
| `types/<type>/` | `BRIEF.md` (platform facts), `PLAYBOOK.md` (how an expert makes it hard), `SEEDS.md` (inspiration with sources), `type.json` (box, answer paths, screens, limits), `kit/` (templates and tested grader code) |
| `tasks/<id>/` | one task: the upload files, `IDEA.md`, `HANDOFF.md`, `meta/` (derived values, reviews, state), `history/v<N>/` |
| `submit/` | packed versions |
| `ledger/ideas.jsonl`, `lessons/<type>.md` | ideas used; what the platform taught |
| `docs/DIAGNOSIS.md` | why ZeeRicks1 burned tokens and what changed |
| `tests/` | `python3 -m unittest discover -s tests` |

## What is proven and what is not
- Proven here: the CLI (10 tests); the CalculiX grader on real `ccx` 2.21 runs (gold 1.00; a rigid-mount answer and a typed-in answer each lose their own checks; any unit system accepted); the Renode runner's script generation and checks on synthetic console output; the board grader on made-up transcripts, including stale pre-reset lines and no serial text at all.
- Not proven: any grader inside the platform's images (the image registry was not reachable from the build machine); the Renode runner against real Renode 1.17 (`CloseFileBackend`, per-board Monitor names); the SDC kit against OpenSTA 3.2.0; how board serial text reaches `report.py` (the kit finds out on the first Verify); whether any task meets the platform's difficulty bar.
- First task of each type: treat it as a calibration run. Record its token cost and the platform result with `zr lesson`.

## Platform note
Every brief says AI-generated tasks are rejected and pressing Run hands a task in for review. The operator states there is a written agreement with Hashlist for this benchmark. Packages are labelled AI-authored in their READ-ME and nothing uploaded claims human authorship.
