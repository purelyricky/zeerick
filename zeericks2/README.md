# ZeeRicks2

Authors and revises Hashlist benchmark tasks for an AI-labelled dataset. The operator names a task type or pastes platform feedback; Claude (or OpenCode, Codex) does the rest in one session and leaves a folder per builder screen.

**One source, three ways to use it.** The skill `skills/hashlist-task/` is the whole method and tooling. `python3 build_dist.py` makes:

| Deliverable | For |
|---|---|
| `dist/hashlist-task-skill.zip` | the skill alone: `~/.claude/skills/` (Claude Code) or claude.ai Settings, Capabilities, Skills |
| `../zeericks-plugin/` and `dist/zeericks-plugin.zip` | the Claude Code plugin: the skill, `/zeericks:new`, `/zeericks:revise`, `/zeericks:result`, and the desk server (book library, FreeCAD box) |
| this folder, `dist/zeericks2-harness.zip` | repo mode: open the folder in Claude Code or OpenCode; `/new`, `/revise`, `/result`; `AGENTS.md` points at the skill |

Types: `cad` ($300, the only type with platform results), `renode` ($300), `board` ($150, five boards), `sdc` ($500), `calculix` ($300).

## Use (repo mode)
```text
/new cad
/revise cad-7        (then paste the review)
/result cad-7 kimi-k3.1-pro 0.64,0.64,0.64,0.64,0.64
```
By hand:
```bash
python3 skills/hashlist-task/scripts/zr.py new cad
```
```bash
python3 skills/hashlist-task/scripts/zr.py beliefs cad-001-20261127
```
```bash
python3 skills/hashlist-task/scripts/zr.py check cad-001-20261127
```
```bash
python3 skills/hashlist-task/scripts/zr.py pack cad-001-20261127
```

## The method in one paragraph
Choose several coupled decisions, each with a plausible wrong reading that still gives a clean answer (METHOD.md). Model the solver's beliefs in `references/beliefs.py` and run `zr beliefs`: gold passes, each wrong belief fails its own check, valid variants pass, every limit binds. Then build from one generator script; give inputs, never results (`zr check` fails a task whose prompt prints a derived value or whose STEP has no solid); pack; let the platform's Verify and Run judge; record what comes back with `zr result` and `zr revise`.

## Workspace contents
| Path | What |
|---|---|
| `tasks/cad-1`, `tasks/cad-7`, `tasks/cad-8` | the 27 November CAD tasks (imported from the handoff), with derived values, evidence and the original generators in `build/` (absolute paths: a record) |
| `tasks/<id>/meta/results.json` | platform runs recorded with `zr result` |
| `ledger/ideas.jsonl`, `lessons/<type>.md` | ideas used and what each result taught (seeded from the skill) |
| `tests/` | `python3 -m unittest discover -s tests` (15 tests; the CalculiX one runs the real solver when `ccx` is installed) |
| `docs/DIAGNOSIS.md` | why ZeeRicks1 spent a million tokens per idea, what changed, and what the handoff showed |

## Proven and not
- Proven here: the CLI; the CalculiX grader on real ccx runs (gold 1.00; rigid-mount and typed-number answers lose their own checks); the beliefs tool on the kit example and the demo; the giveaway check on cad-1 and cad-7 (clean) and cad-8 (a coincidental 12.0 flagged as a warning); the Renode runner's script generation; the board grader on made-up transcripts.
- Not proven: graders inside the platform's images (registry blocked from the build machine); Renode against real Renode; SDC against OpenSTA; how board serial text reaches `report.py` (the first Verify tells); difficulty of any non-CAD type; whether plugin, harness or skill makes better tasks (the handoff's controlled test, 5 tasks per arm, is still to be run).
