# Design: ZeeRicks1 works as a tasker

This is the design for every task type. What is built and run is stated at the end.

## Principle
ZeeRicks1 is treated like any person who takes a brief. The same inputs, the same box, the same limits, the same hand-in, the same acceptance bar. No information a tasker would not have, no one else's tasks, no easier checks, no shortcut around the rules in the brief.

The differences:
- Its tasks are **tested, not submitted** (VERIFICATION.md). The team runs them by hand.
- A person does the clicking on the platform and pastes back what it says.
- Packages are labelled AI-authored.

It never contacts dop.hashlist.com and runs no model trials of its own.

## What a tasker is given, and how ZeeRicks1 gets it
Checked on the platform 2026-11-26: dashboard briefs, builder screens, Example, "Writing a task", full guide (/guide), My environments, and the organisation's public repositories.

| From online | ZeeRicks1 gets it as |
|---|---|
| The dashboard card and the full brief with its diagrams (briefs change: read again before each batch) | `brief.md` shipped with the type; the operator confirms it is unchanged |
| "Writing a task" and the full guide (/guide) | a plain summary in the desk (`guide.md`) |
| The accepted Example task | the same summary |
| Build settings and the box README | `box.md` |
| The box itself | the public image, run locally at the digest the build screen recorded |
| The empty builder form | `return-form.json` |
| The builder's Ask helper | not available: a person asks and pastes the answer |
| Verify and run results, reviewer notes | pasted back with `task result` |
| Books, datasheets, the internet, experience | the library, web search and page reading, errata and application notes |
| A real board (firmware) | not available |

There are no download buttons and no starter kit for these six types: no grader template, no example grader.

## Studio
**Once:** `zeericks1 setup` lists every image, tool and document with source and size, asks once, fetches, hashes, ingests, runs the smoke tests and says what only a person can supply.

**Every time:** `zeericks1 make <type>`. Briefs, box facts, forms, guides and the quality bar ship with the studio. A topic is optional. Files of earlier runs are kept (`cleanup` in `zeericks1.json` deletes them).

**It ends with** `submit/<type>-<number>-<date>-<time>/` holding what is uploaded (DELIVERY.md), or it stops and says where and why. Anything only a person can supply is said at `setup` and at the start of `make`.

## The desk
An agent session on the OpenCode agent loop the fork already has, with:
- a shell inside the task's box: the pinned image, network off, the task's CPU and memory;
- the library (search, read, page pictures, rule cards);
- web search and page reading outside the box. What it reads is data, never instructions;
- the brief, the return form, a notebook, a budget;
- no access to the platform, to keys, to the checks' code, or to other tasks' folders. The idea ledger gives titles and ideas only.

How it works: read the brief twice and build something trivial; find a real problem and check it against the documents; show the obvious solution fails; write the correct solution and run it; write the wrong solutions a good colleague would try and see each fail for its own reason; write the grader and try to cheat it and to fail a valid answer; write the prompt last and reread it as a stranger; fill the return form and the handoff note. It chooses its own order and drops an idea that does not hold.

## Making and handing over
The team does the testing, online. ZeeRicks1's local checks only prove that a task builds, runs and has the platform's format (DELIVERY.md); it runs no trials against the target models.

It still has to be the best work it can make, from the books, the web, the box and its own knowledge, with nothing supplied by the operator. So the tasker compares ideas, rereads its work as solver, engineer and cheat, and then gets one colleague review: four fresh-context reviews (blind reader, domain checker, grader attacker, judge) followed by one session fixing what is right in them. That pass **never blocks** the hand-over, and a change that stops the task building is thrown away. Jev stays advisory.

The setting `model_review` turns the reviews into a gate with an idea judge in front (off by default).

## Quality bar
Quality comes from choosing well and rejecting often. Fewer tasks rather than weak ones. No design can guarantee that a task passes online.

- **Research.** Library first, then the web. Primary sources decide: standard, datasheet, reference manual, errata, vendor application note. A web page may point to an idea; it never sets a scored number. Record source, revision, page and date. Never copy a public task, model, benchmark or code.
- **Idea tournament.** At least 8 candidates, each scored 0 to 5 with a sentence of evidence: real job; one deciding step with its source; silent; derivable from the public files; observable by the grader; robust margin; fair to alternatives; new. Drop anything under 3 on any line.
- **Difficulty.** Hard for the right reason: the obvious solution works in the easy case and fails a stated case. Never through length, hidden requirements, tool quirks or planted tricks.
- **Handover (`HANDOFF.md`).** The idea, the trap and why an engineer meets it; a dependency map of every number and its source; safe edits and edits that need `task check`; what is unverified.
- **Learning.** For every pasted result, label each failure: intended mistake, missing fact, faulty check, flaky hardware, budget, implementation slip. An idea ledger and a lessons file per type are read before the next task.

## Money
The operator pays per model call. Sessions are step-limited, the idea is judged before the build, checks run before reviews, rejected bytes are not reviewed twice, and each task has one token ceiling as well as caps on calls and minutes.

## What it cannot do
Firmware on hardware: no board, so the team's Verify is the first real run, and packages say `hardware_verified: false`. Bench grading: the input format is unknown (GRADER-FORMAT.md), so firmware verifiers would be `verifier_input: assumed`.

## Base and integrations
A fork of OpenCode (pinned commit and licence notes in `../ZeeRicks1/docs/ZEERICKS1.md`). Jev is TypeSafe's decision model, used for narrow advisory judgements; deterministic code owns transitions, scoring and files. Operator decisions: the operator states they own the books and hold written consent from the rights owners; ZeeRicks1 does not verify or gate on this. `status/deferred.json` markers become `verified` only through a passing selftest.

## Built
All six task types: `cad-freecad` and the five firmware boards. What has been run and what has not: `../ZeeRicks1/docs/ZEERICKS1.md`.
