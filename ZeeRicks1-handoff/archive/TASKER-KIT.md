# ZeeRicks1 is a tasker: what it is given, and what it hands in

Checked on the platform 2026-11-26: dashboard briefs, builder screens, Example, "Writing a task", full guide (/guide), My environments, and the organisation's public repositories.

## A. What a tasker is given (ZeeRicks1 must hold all of it before `make`)

| Item | Where a tasker gets it | ZeeRicks1 has it |
|---|---|---|
| The brief, with its diagrams | dashboard card and the builder's Brief button | tasks/<type>/brief.md and images/; CAD in task-contract.md and ACCEPTANCE.md |
| The box: pinned image, limits, locked README | builder 2.x and 3.1 | box.md, environment/Dockerfile |
| The image itself and how it builds | ghcr.io (public); source github.com/Talentrator/dop-docker-images | CAD image pulled (digest differs, ACCEPTANCE 15). **Five board images not pulled** |
| A way to try things in the box | the box | `run` in the pinned image. To build |
| Writing guides | "Writing a task" and /guide | rules folded into DELIVERY.md, AUTHORING-QUALITY.md |
| An accepted example | site menu, Example | summarised in section C. Its grader and ranges are hidden |
| The builder form | screens 3 to 5 | tasks/<type>/return-form.json |
| Verify results and run results | after upload | pasted back (`task result`) |
| The builder's Ask helper | builder header | **not available to ZeeRicks1**; a person asks and pastes the answer |
| Their own engineering knowledge | experience | the book library and web research |
| A real board (firmware) | Hashlist's bench through Verify | not available locally |

There are no download buttons and no starter kit for these six: no grader template, no example grader. The CAD and firmware briefs ship none.

## B. What a tasker hands in

Exactly the fields in `tasks/<type>/return-form.json`, one file per type:
`cad-freecad`, `nano-matter`, `psoc6-ai`, `uno-q`, `nucleo-h503rb`, `xg24-devkit`.

ZeeRicks1 returns, in `submit/<task-id>/`: the files at the paths in the form, the filled `form.json`, `README-upload.md` (screen by screen), `HANDOFF.md`, and `evidence/rehearsal.log`. Export is refused if a required field is empty, a placeholder survives, or a `proof` is missing.

## C. The bar, from the accepted example (a radar fault-diagnosis task, Python)
- The prompt is short and reads like a work request. The detail (data layout, answer format, what is known) is in CONTEXT.md.
- The correct answer is **computed from the shipped data** by a reference solver inside gold.py, not typed in.
- Four wrong answers, each opening with a comment naming the one mistake.
- Twelve steps, one claim each, scored by code. Some steps check that a healthy item is **not** blamed.
- The task needs judgement across several cases, not one trick.
The reviewer's note praised the separation between models. Do not copy its content.

## D. Ask the team for these (they decide what can be completed)
1. **The `dop` repository.** The full guide describes `dop new-task`, `dop build`, `dop check-grader` and committed example tasks. With it ZeeRicks1 can check a grader the way the platform does, instead of imitating it. This is the most useful single item.
2. **One working bench grader** for any board: how serial text reaches `report.py`. Without it no firmware package can be completed.
3. Whether `failure_category` uses the guide's list (`no_submission`) or the CAD brief's (`no_answer_file`). They differ; the CAD brief is used for CAD until told otherwise.
