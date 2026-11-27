# ZeeRicks1 handoff

ZeeRicks1 works like a tasker handed a brief. It returns what to submit and what to check; the team uploads and runs it by hand.

## Start

```powershell
cd ..\workspace; node ..\ZeeRicks1\packages\cli\bin\zeericks1.cjs setup
```

`setup` lists every image and document with source and size and asks before fetching. After it, the same command with `make cad-freecad` in place of `setup` authors a task. It spends model calls on your signed-in model.

## Where it stands
All six task types are built. `setup` and the board and CAD rehearsals run for real. What a real `make` has produced: `PROGRESS.md`.

## Files
| File | What it says |
|---|---|
| DESIGN.md | How ZeeRicks1 works as a tasker, the reviewer, the quality bar, what is built |
| DELIVERY.md | The delivery rule, form fields, rehearsal, acceptance requirements, what to ask the team for |
| VERIFICATION.md | The operator statement, who does what, platform acceptance numbers, states |
| SOURCES.md | Standards, books and vendor documents with addresses |
| GRADER-FORMAT.md | What `report.py` writes, and what is unknown about firmware grading |
| tasks/ | Per-type facts. `cad-freecad/platform.md` holds the platform observations and image digest |
| PROGRESS.md | What was done, run and left |
| archive/ | Retired specs and prompts, and run logs in `archive/proofs/` |
| prompts/60-apply-now.md | The instruction the current build answers |
| books/ | The operator's books |

How the code runs: `../ZeeRicks1/docs/ZEERICKS1.md`. Keys are in `../pinecone.md`: read at run time only, never printed or copied. Never contact dop.hashlist.com.
