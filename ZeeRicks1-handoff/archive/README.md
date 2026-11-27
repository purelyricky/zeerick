# ZeeRicks1 implementation handoff

## Start here (one command; ignore the older start commands further down)

```powershell
claude --dangerously-skip-permissions (Get-Content -Raw prompts/50-tasker-agent.md)
```

Run it in a disposable VM or container. Main design: **TASKER-AGENT.md** (ZeeRicks1 works as a tasker). prompts/30, 35 and 40 are parts it calls on, not separate starting points.

> **Testing and handover:** VERIFICATION.md and AUTHORING-QUALITY.md replace anything here about testing or submitting. The team runs tasks online by hand; ZeeRicks1 runs no model trials.

Build ZeeRicks1 as a fork of OpenCode with a rebranded terminal interface and a CAD task authoring pipeline. Once built, you type `make a task` and ZeeRicks1 chooses the case from a vector database of engineering books and standards, builds the part and grader with FreeCAD, reviews its own work with help from Jev, and writes a `submit/` folder you upload on the platform. Verify and Run happen online and are not repeated locally.

## Start Claude Code

Copy this folder into a disposable development VM or container (not your main profile). Use a scoped development workspace with only the repositories and credentials required for development. The requested flag bypasses Claude Code's approval prompts.

```bash
cd ZeeRicks1-handoff
claude --dangerously-skip-permissions "$(cat prompts/00-build-zeericks1.md)"
```

On Windows PowerShell, `$(cat ...)` does not work. Use:

```powershell
cd ZeeRicks1-handoff
claude --dangerously-skip-permissions (Get-Content -Raw prompts/00-build-zeericks1.md)
```

For an approval-enabled session use `claude "$(cat prompts/00-build-zeericks1.md)"`. These commands assume an authenticated Claude Code installation and network access for development. The evaluated CAD model runs offline.

## Bundle

| File | Purpose |
|---|---|
| tasks/ | One folder per firmware brief (instructions, brief, box, books, Dockerfile, images) plus `_shared/` |
| prompts/30-extend-task-types.md | Claude Code prompt that adds those types to the built harness |
| DEFERRED.md | **Read first.** Operator decisions (rights consent given) and the checks postponed until Docker, Jev and the book files exist |
| provide-checklist.md | **Start here.** What you supply, what you install, what comes out and which platform field each output fills |
| platform.md | Live task-builder observations (two passes, all 19 screens) and CAD delivery contract |
| architecture.md | OpenCode fork, Jev integration, execution boundaries and implementation milestones |
| research.md | Engineering bibliography and mandatory vector retrieval design |
| task-contract.md | Intake, deliverables, grading, validation and packaging |
| prompts/00-build-zeericks1.md | Claude Code implementation kickoff |
| prompts/10-author-task.md | Runtime authoring instruction |
| prompts/20-audit-task.md | Independent validation instruction |
| intake.example.json | Optional intake for a case you supply yourself |

The primary target is your separate project, with AI-generated task packages enabled and attributed. The observed Hashlist program requires human-authored tasks. Its workflow is used here as a technical reference. Keep provenance accurate and configure the target destination's own submission rules.

## Extend to the firmware task types

From this folder, after the CAD build:

```powershell
claude --dangerously-skip-permissions (Get-Content -Raw prompts/30-extend-task-types.md)
```

## Quality, handover and results

Read VERIFICATION.md and AUTHORING-QUALITY.md. Then:

```powershell
claude --dangerously-skip-permissions (Get-Content -Raw prompts/40-quality-and-handoff.md)
```

Run this before prompts/30 (the firmware types).

## Run this first: acceptance fixes

ACCEPTANCE.md lists what a package must satisfy and where the CAD pipeline falls short. Order: prompts/35, then 40, then 30.

```powershell
claude --dangerously-skip-permissions (Get-Content -Raw prompts/35-fix-cad-acceptance.md)
```


**DELIVERY.md**: nothing is delivered unrun; lists every builder field. **ACCEPTANCE.md** and `tasks/<type>/REVIEW.md` are review comments for Claude.

**TASKER-KIT.md**: what a tasker is given and hands in; `tasks/<type>/return-form.json` is the output shape for all six types.
