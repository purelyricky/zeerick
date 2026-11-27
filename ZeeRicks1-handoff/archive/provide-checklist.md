# How you work with ZeeRicks1

> **Testing and handover:** VERIFICATION.md and AUTHORING-QUALITY.md replace anything here about testing or submitting. The team runs tasks online by hand; ZeeRicks1 runs no model trials.

Current state: the book files, Docker and the Jev key are not provided yet. The build goes ahead without them and the live checks are postponed. See DEFERRED.md.

You say `make a task`. ZeeRicks1 picks the case, builds the package and checks it, then writes a folder to submit. You carry it to the platform, press Verify, press Run, and paste any problems back.

## A. One-time setup (you)

| Item | Notes |
|---|---|
| FreeCAD, pick ONE | **Docker (default):** install Docker Desktop. ZeeRicks1 pulls the public grader image and runs `freecadcmd` inside it. No FreeCAD install. **Or local:** install FreeCAD 1.1.4 exactly. Set `freecad_runner` to `docker` or `local` in the config. If it is unset, ZeeRicks1 uses Docker when it finds it, then a local `freecadcmd`, and otherwise stops with a clear message |
| FreeCAD MCP (optional) | For interactive part building in stage 3. Audit it and pin a revision |
| Hosted vector store (Qdrant Cloud) | Set `QDRANT_URL` and `QDRANT_API_KEY`. Holds the `chunks` and `rules` collections for the book corpus |
| Bun and Node | For the OpenCode fork, at the versions its lockfile pins |
| `TYPESAFE_API_KEY` | For Jev. Not provided yet. Jev stays `pending`, and the stages that use it take their fallback path |
| A generation model key | Whatever the fork is configured to use |
| Books and standards | The corpus. Needed before the first real `make`, not for the build. You hold written consent from the owners, and ZeeRicks1 does not check rights. Without the paywalled standards it works from the handbooks only |

## B. Each task (you)

Type `make a task`. Optionally add a topic, for example `make a task about bolted joints`, or `--review-card` to approve the case card before the part is built. That is all.

An optional intake file is available when you have a real case of your own (`intake.example.json`). It is not needed.

## C. Provenance

The Hashlist CAD brief says tasks must be hand-made and declines AI-generated submissions. You have chosen to use ZeeRicks1 anyway, for your own project. Every package carries an AI-authored label in its manifest, and it is never removed. If you submit to Hashlist, that is your decision and you take its rules into account.

## D. What comes out: `submit/<task-id>/`

Numbered in platform screen order, so you can work down it.

| File or folder | Platform screen | Action |
|---|---|---|
| `01-title.txt` | 4.1 Task title | paste |
| `02-CONTEXT.md` (optional) | 4.2 Context | paste or upload |
| `03-PROMPT.md` | 4.3 Prompt | paste or upload |
| `04-environment/` (STEP and text handouts) | 3.1 Files, becomes `/app/data/task/` | upload folder |
| `05-steps.md` | 5.1 Your steps | paste |
| `06-gold.py` | 5.2 Correct answer, Python. Set the answer to `/app/part.FCStd` and add `/app/part.py` | upload |
| `07-naive_a.py`, `07-naive_b.py` | 5.3 Common mistakes | upload each |
| `08-verifier/` (`grade.py`, `report.py`) | 5.4 Scored steps | upload |
| `README-upload.md` | all | the click-by-click map |
| `evidence/` | not uploaded | sources, citations, the quality review and the local gate results, kept for you |
| `manifest.json` | not uploaded | hashes, versions, AI-authored label |

Then, on the platform:
1. Press Verify and fix anything it lists.
2. Press Run. This also submits for review, so only press it when you are happy.
3. If Verify or Run reports a problem, save the message to a file and run `zeericks1 task revise <task> --feedback <file>`.

## E. What the harness checks itself

Quality review (stage 5) and a small local gate: gold scores 1.00, the two mistakes score below 1.00 on the checks their notes name, a grade takes under 15 minutes, and nothing private is in the model's folder. It does not repeat the platform's Verify, Kimi or Opus runs.

## F. When the harness stops

It stops and says why if it cannot ground a scored number in a retrieved corpus source, or if a needed capability is still `pending` (FreeCAD, corpus), or if no candidate survives the quality review. It never guesses a governing limit. A task whose inputs were synthetic is labelled so.
