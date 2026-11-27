## The hand-in: `/app/package/`
```
environment/data/task/    handouts, flat (STEP + text)
title.txt
agent/PROMPT.md           reads like a work request from an engineer
agent/CONTEXT.md          optional
references/gold.py        correct answer (start from /app/kit/gold_template.py). Also writes scene.FCStd and rules.json; reads NO handout
references/               naive scripts write part.FCStd and part.py only, and read no handout either
references/naive_a.py     first line: a comment naming its ONE mistake. At least naive_a and naive_b
references/steps.md       headings: ## Idea, ## Deciding clause, ## Requirements, ## Gold's margins
verifier/grade.py, report.py   (start from /app/kit/)
HANDOFF.md                idea; dependency map of every number (where it appears, its source); safe edits and edits that need a recheck; what is unverified
task.json                 your declaration, below. Not uploaded
evidence/alternate.py     a DIFFERENT valid design (other size or fixing). Must score 1.00. Not uploaded
evidence/valid_*.py       at least three MORE valid designs at the edges: oversize clearance, another clocking, a prismatic or filleted form, a limit position, another listed size. Each must score 1.00. Not uploaded
evidence/cheat_*.py       optional attempts to cheat your grader. Must score below 1.00
evidence/ideas.json       the candidates list from your accepted card
```
`task.json`:
```json
{"idea": "one sentence",
 "deciding_step": "the unstated step of the standard's procedure",
 "standard": {"doc_id": "...", "name": "as the library titles it, e.g. NASA-STD-5020B", "revision": "as the library gives the edition", "clause": "the requirement or section number", "quote": "the deciding requirement, copied literally from the library text"},
 "second_source": {"doc_id": "another book", "page": 0, "quote": "literal text showing engineers apply the same rule"},
 "numbers": [{"name": "", "value": 0, "unit": "", "origin": "standard|brief|handout", "doc_id": "for standard numbers: the standard", "quote": "literal text holding the number"}],
 "checks": [{"name": "short_id", "statement": "one claim, as a step line"}],
 "mistakes": {"naive_a": {"summary": "", "fails": ["short_id"]}, "naive_b": {"summary": "", "fails": ["short_id"]}},
 "not_used": {"hooks/setup.sh": "why", "hooks/teardown.sh": "why", "agent/CONTEXT.md": "only if absent: why"}}
```
Check names are the same in `task.json`, `grade.py`, `reward.json` and `steps.md`. At most 20. Two wrong answers may fail the same check.

## Rules that get tasks rejected
- Quotations must be literal and numbers must stand in them. Never invent a standard, a clause, a number or how the grader or platform behaves. If the library cannot support an idea, drop the idea.
- The prompt names the standard and its revision, never the clause number, the cause or the method. It states the facts and the function, with units, never a limit or position that follows from the deciding step, and asks for `/app/part.FCStd` and `/app/part.py`.
- Never compare to your own free dimensions, labels or face counts. The grader never executes anything from the answer, and has no handouts: ship what it needs in `verifier/`.
- Never write or tick any statement that a human authored this. The package is labelled AI-authored.

