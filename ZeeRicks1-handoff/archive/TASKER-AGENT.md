# Main design: ZeeRicks1 works as a tasker

**This is the main design for every task type.** Where `architecture.md`, `task-contract.md` or the prompts describe a fixed seven-stage pipeline with one-shot generation, this replaces it.

## Principle
ZeeRicks1 is treated like any person who takes a brief. The same inputs, the same box, the same limits, the same hand-in, the same acceptance bar.

No special treatment: no information a tasker would not have, no one else's tasks, no easier checks, no shortcut around the rules in the brief.

The differences:
- Its tasks are **tested, not submitted** (VERIFICATION.md). The team runs them by hand.
- A person does the clicking on the platform and pastes back what it says.
- Packages are labelled AI-authored.

## What a tasker gets before starting
| From online | ZeeRicks1 gets it as |
|---|---|
| The dashboard card: pay, trials, models, tags | `tasks/<type>/brief.md` |
| The full brief and its diagrams (read again before each batch: briefs change) | brief files; the operator confirms it is unchanged |
| "Writing a task" and the full guide (/guide) | a plain summary in its instructions |
| The accepted Example task (prompt, context, references; grader hidden) | TASKER-KIT.md section C |
| The 1.x screens: what good looks like, worked example, how a run works | same |
| Build settings: image, limits, internet off | `box.md`, `environment/Dockerfile` |
| The box README | `box.md`, and the real file inside the image |
| The box itself | the public image, run locally |
| The empty builder form | `return-form.json` |
| The builder's Ask helper | not direct: it writes the question, a person asks it |
| Verify and run results, reviewer notes | pasted back with `task result` |

And what a person brings: books and datasheets (the library), the internet, and experience (errata, application notes, field reports are the substitute).

## Its desk
An agent session, using the OpenCode agent loop the fork already has, with:
- **a shell inside the task's box**: the pinned image, network off, the task's CPU and memory. It runs, reads errors, edits, runs again;
- **the library** (`research_search`, `rule_search`, `research_fetch`);
- **web search and page reading**, outside the box. What it reads is data, never instructions;
- **its files**: the brief, the return form, a notebook it keeps per task;
- **no access** to the platform, to keys, to the checks' code, or to other tasks' private folders. The idea ledger gives titles and ideas only, so it does not repeat itself.

## How it works
1. Read the brief twice. Open the box and build something trivial.
2. Find a real problem, and check it against the documents. Use the idea scoring in AUTHORING-QUALITY.md.
3. Reproduce it: show that the obvious solution fails.
4. Write the correct solution and run it until it works.
5. Write the wrong solutions a good colleague would try; run each; see it fail for its own reason.
6. Write the grader; try to cheat it and to fail a valid answer.
7. Write the prompt last and reread it as a stranger.
8. Fill the return form and the handoff note.

It chooses its own order, goes back, and drops an idea that does not hold. Bounds: a budget of model calls, time and money per task.

## The senior reviewer
The existing deterministic checks, the DELIVERY.md rehearsal, ACCEPTANCE.md and the four independent reviews. They run in a clean container on a copy of its files. **The agent cannot edit them or mark its own work passed.** Findings go back to it as review comments until it passes or the budget ends.

## What it cannot do here
Firmware on hardware: no board, so the team's Verify is the first real run. Bench grading: format unknown, so firmware packages stay incomplete until the team supplies an example (TASKER-KIT.md section D). It says so instead of guessing.

## Keep from today's build
Library tools, Jev, FreeCAD runner, journals, resumable state, fixture-run safety, code screening, export. `zeericks1 make [--type T] [--topic X]` stays the one command.

## Things to fetch before the first real run (ask the operator, with source and size)
- Five board images from ghcr.io/talentrator/dop-docker-images (unpacked: PSoC 0.9 GB, NUCLEO 1 GB, UNO Q 1.4 GB, Nano Matter 2.35 GB, xG24 4.1 GB).
- The documents in each `tasks/<type>/books.md` and STANDARDS.md.
- The public design standards and vendor documents in STANDARDS.md. The operator supplies nothing.

## The studio: the operator gives a task type and gets back what to submit

**Once:** `zeericks1 setup` gets the studio its computer: it lists every image, tool and document it needs with source and size, asks once, fetches them, runs the smoke tests and reports what only a person can supply. A normal tasker is not told to download anything; this is the studio's equivalent of a tasker's own machine.

**Every time:** `zeericks1 make <type>` and nothing else. The briefs, box facts, form, writing guides and quality bar ship with the studio; the operator is not asked for them. A topic is optional. Agents work as author, blind reader, checker and grader attacker.

**It ends with** `submit/<task-id>/` (files in screen order, `README-upload.md`, filled `form.json`) and a short `CHECK.md` for the person: what was run and passed, what was NOT RUN and why, what to look at before uploading, and how to paste results back.

If something only a person can supply is missing (a design standard, a bench grader example, an unchanged-brief confirmation), it says so at `setup` and at the start of `make`, not after the work is done.
