# ZeeRicks plugin for Claude Code

Makes CAD (FreeCAD) and firmware tasks with Claude as the agent.

## Install

In Claude Code, with the path of this folder:

```text
/plugin marketplace add C:\path\to\zeericks-plugin
/plugin install zeericks@zeericks-local
```

When asked, give the **workspace folder** (the one holding `zeericks1.json`, the library, `work/` and `submit/`). Restart Claude Code.

Needs on this machine: Docker Desktop (running), Bun, Node, and for setup Python and `uv`.

## Use

```text
/zeericks:make-cad
/zeericks:make-cad cad-freecad "a hydraulic manifold interface"
/zeericks:setup
```

The output is in `<workspace>/submit/<task>/`; notes about it are in `<workspace>/work/<task>/record/CHECK.md`.

## What is inside

| Part | Does |
|---|---|
| `desk` MCP server | the locked box, the library, idea card checks, rehearsal, export |
| `tasker` agent | authors the task; reaches only the box, the library and the web |
| `idea-judge` agent | refuses easy ideas before anything is built |
| `reviewer` agent | blind reader, domain checker, grader attacker, final judge |
| `make-cad` skill | the loop |
| `core/` | the studio's own code, task types and grader kits |

Not included: keys, books, standards, or earlier tasks. They stay in your workspace.

## Differences from `zeericks1 make`

- The model is Claude, on your Claude plan, not the studio's model.
- No hard token ceiling or step count; agents have turn limits only.
- The loop is followed by Claude from the skill. The server enforces the important gates: no package is written before an idea is accepted (through `box_write`), and nothing is exported unless it rehearses.
- The tasker is told not to fetch the platform; Claude Code does not enforce that.
- Your main Claude session keeps its other tools. Only the tasker and reviewers are restricted.

Every package is labelled AI-authored. The plugin never contacts the platform.
