# How tasks are checked and run

**This file overrides anything else in the bundle about testing or submitting.** Read it with DEFERRED.md and AUTHORING-QUALITY.md.

## Operator statement (recorded 2026-11-26)
The operator states: Hashlist has agreed. This is part of the team's project; ZeeRicks1 authors the tasks, taskers modify them, and the team runs them online on a special account with auto-submission deactivated. The operator cannot share more. This is the operator's statement; nothing here has verified it, and the assistant that wrote these files has not seen that account.

Scope: CAD (FreeCAD) and the five firmware types (tasks/).

## Who does what
| Step | Who |
|---|---|
| Research, author, check the task's own files, package | ZeeRicks1 |
| Review and modify | taskers |
| Upload, Verify, Run | the team, by hand, on the special account |
| Paste results back | the team |
| Repair, record the outcome, learn from it | ZeeRicks1 |

ZeeRicks1 never signs in, clicks, uploads, or holds credentials for the platform, and **runs no model trials of its own**. Before the first Run, the person running confirms on that account that Run does not submit for review. The screens on a standard account say that it does.

Authorship: packages stay labelled AI-authored. ZeeRicks1 never ticks or writes an authorship confirmation.

## What ZeeRicks1 still checks before handing over
These check the task's own files, so platform runs are not wasted on broken ones. They are not model tests.
1. Every scored number traces to a checked source.
2. Handouts or starter, gold and each wrong solution build (FreeCAD, or compile in the board image).
3. CAD: gold scores 1.00; each wrong fails exactly its named checks; a different valid design passes; empty and malformed answers score 0.
4. Firmware: the grader scores hand-written serial transcripts as expected (labelled synthetic); a "prints the expected text" fake fails. Hardware behaviour is unknown until the team's Verify.
5. Nothing private is in the public folder.

## Platform acceptance to aim at
- CAD: Kimi K3.1 Pro passes every check at most 2 of 5; at least one run of either model passes; Verify SOUND.
- Firmware: Run screen shows Kimi K3, Claude Opus 5.5 and Qwen3.8 Max in stages (cards say 6 trials, 1 model). No threshold is published; a task models solve easily is rejected. Our target: some passes and some failures for the intended reason.

## States
`draft -> grounded -> checked -> handed-over -> verified-online -> run-online -> passed` or `rejected`. The first four come from code. The online states are set only from pasted results, with date and who ran it.

## Storage
```text
library/<type>/<task-id>/
  submit/       upload folder in screen order, README-upload.md, HANDOFF.md
  private/      sources, case card, reviews, check results
  results/      pasted Verify and Run outputs, failure labels
  manifest.json state, hashes, image digest, versions, AI-authored label
```

## Commands
```text
zeericks1 make [--type T] [--topic X]
zeericks1 task check TASK                 # rerun the checks after a tasker's edit
zeericks1 task result TASK --file FILE    # record pasted Verify or Run output
zeericks1 task revise TASK                # repair from the recorded result
zeericks1 library list | show TASK
```
