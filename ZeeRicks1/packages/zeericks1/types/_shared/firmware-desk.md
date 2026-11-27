## The hand-in: `/app/package/` (firmware)
```
environment/data/task/    flat files only: the starter source, the bug report or change request, a bench log, register notes
title.txt
agent/PROMPT.md           names the folder to hand in (for example __EXAMPLE__) and every graded property with numbers and units
agent/CONTEXT.md          optional
references/gold.py        creates the correct answer folder (start from /app/kit/reference_template.py; it must run the build command's input, nothing else)
references/naive_a.py     like gold.py, one mistake, named in the first line. At most three
references/steps.md       headings: ## Idea, ## Trap, ## Checks, ## Bench
verifier/report.py        (start from /app/kit/report.py)
HANDOFF.md                idea; every number and where it comes from; safe edits and edits that need a recheck; what is unverified
task.json                 your declaration, below. Not uploaded
evidence/starter.py       creates the starter folder from the handouts, so that it can be built
evidence/transcripts/     gold.txt, one per wrong (naive_a.txt ...), fake.txt (firmware that only prints the expected text). Written by you: SYNTHETIC
```
`task.json`:
```json
{"idea": "one sentence", "deciding_step": "what the solver must work out",
 "answer": "__EXAMPLE__",
 "numbers": [{"name": "", "value": 0, "unit": "", "origin": "brief|handout|document", "source": "document, revision, page or URL", "quote": ""}],
 "checks": [{"name": "short_id", "statement": "one claim, as a step line"}],
 "mistakes": {"naive_a": {"summary": "", "fails": ["short_id"]}},
 "not_used": {"hooks/setup.sh": "why", "hooks/teardown.sh": "why", "agent/CONTEXT.md": "only if absent: why"}}
```
Check names are the same in `task.json`, `report.py`, `reward.json` and `steps.md`. At most 20.

Rules for firmware:
- gold.py and every naive script carry the full source text and read nothing from `/app/data/task`: the CAD platform runs gold.py with no handouts, and a firmware bench may do the same.
- **Nothing is known about how the bench hands over serial text, or what it types.** Grade only text your firmware itself prints after reset. Never depend on an echo of commands, a marker, a timestamp or a log line that the bench would have to add, and do not design a task that needs the grader to type commands. A verdict that rests on such an assumption makes the correct answer score zero on the real platform.
- The obvious fix must work in the easy case and fail a stated case. A task whose starter already is the only mistake, or whose change note spells out the fix, is too easy: choose another.
- Build the SDK or core examples first to learn the box. Read headers and examples in the box: they are your best documents.
- Starter, gold and every wrong must build with the box's own command.
- No hardware here: never claim behaviour you have not seen. Ranges with margin, never exact values.
- Output must not be fakeable: tie graded values to something measured on the chip, carried across a reset, or sent in over serial.
- Never write option bytes, protection levels, fuses or anything that survives a mass erase.
