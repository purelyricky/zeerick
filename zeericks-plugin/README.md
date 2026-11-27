# ZeeRicks plugin for Claude Code (v1.0)

Authors and revises Hashlist benchmark tasks with Claude: CAD (FreeCAD), Zephyr on Renode, real-board firmware (NUCLEO, UNO Q, Nano Matter, xG24, PSoC 6), SDC timing constraints, CalculiX FEA. One Claude session per task; no judge or reviewer agents; no model grades anything locally.

## Why v1.0 changed
The tasks that met the platform's bar (cad-7: Kimi 0 of 5 full; cad-1 harder: Kimi 1 of 5) were built by Claude working freehand in one session, using the plugin's library tools and a checker, not by the idea-judge, tasker and four-reviewer loop of v0.3 (that loop's one plugin run stopped after an idea verdict and built nothing). v1.0 packages that way of working: the `hashlist-task` skill, its free checker `zr`, the beliefs step that proved each mistake costs a check, and the desk server for the book library.

## Install
```text
/plugin marketplace add C:\path\to\zeericks-plugin
/plugin install zeericks@zeericks-local
```
Optional: give the workspace folder holding your book library when asked (the desk server uses it). Restart Claude Code.

Needs Python 3. For the library and the FreeCAD box: Bun, Docker and a set-up ZeeRicks workspace (`/zeericks:setup`).

## Use
Open Claude Code in the folder where tasks should be written, then:
```text
/zeericks:new cad
/zeericks:new board --board nucleo
/zeericks:revise cad-7            (then paste the reviewer's text)
/zeericks:revise C:\old\submit\cad-2-20261127-0004
/zeericks:result cad-7 kimi-k3.1-pro 0.64,0.64,0.64,0.64,0.64
```
Or just ask: "make a Renode task", "the reviewer says this is too easy: ...". The skill triggers on its own.

Output: `submit/<id>-v<N>/`, one folder per builder screen plus `READ-ME-DO-NOT-UPLOAD.txt`, and a zip.

## What is inside
| Part | Does |
|---|---|
| `skills/hashlist-task/` | the skill: procedure, references (rules, method, revising), five task types with brief, playbook, seeds, kits; `scripts/zr.py` (no model calls) |
| `commands/` | `/zeericks:new`, `/zeericks:revise`, `/zeericks:result` |
| `.mcp.json`, `server/`, `core/` | the desk server: `research_search`, `research_read`, `research_page`, `rule_search` over the book library; `studio_status`; the FreeCAD box. Optional |
| `skills/setup/` | prepare the library and images |

The skill is built from `zeericks2/skills/hashlist-task` by `zeericks2/build_dist.py`; edit it there.

## The skill on its own
`hashlist-task-skill.zip` (from `zeericks2/dist/`) works without the plugin: unzip into `~/.claude/skills/` for Claude Code, or upload it in claude.ai under Settings, Capabilities, Skills (code execution on). Without the plugin there is no book library; the skill then quotes public sources.

## Never
Contact the platform, upload, verify, run or submit anything; remove the AI-authored label; claim human authorship.
