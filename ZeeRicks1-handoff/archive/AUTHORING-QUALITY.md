# Authoring professional-grade tasks

Quality comes from choosing well and rejecting often. ZeeRicks1 ships fewer tasks rather than weak ones. No design can guarantee that a task passes online.

## 1. Research
- Use the library first, then the internet. Primary sources decide: standard, datasheet, reference manual, errata, vendor application note. A web page or forum post may point to an idea; it never sets a scored number.
- Record source, revision, page or URL, and access date for each fact. Check the revision is current.
- Look for evidence the problem bites in real work: errata items, application notes warning of it, field reports.
- Never copy a public task, CAD model, benchmark or code into a package.

## 2. Idea tournament
Generate at least 8 candidates per task. Score each 0 to 5, with a sentence of evidence:

| Criterion | 5 means |
|---|---|
| Real job | An engineer would be handed exactly this |
| One deciding step | Stated in one sentence, with its source |
| Silent | A competent first attempt misses it |
| Derivable | Reachable from the public files alone |
| Observable | The grader measures it directly |
| Robust | Wide margin between right and wrong |
| Fair to alternatives | Other valid solutions pass |
| New | Unlike the brief's ideas and our idea ledger |

Drop any candidate scoring under 3 on any line. Jev ranks; code decides. Develop the best two to a one-page case card, then build one and keep the other in reserve.

## 3. Difficulty
Hard for the right reason: the obvious solution works in the easy case and fails a stated case. Never hard through length, hidden requirements, tool quirks or planted tricks.

## 4. Independent reviews, each in a fresh context
| Reviewer | Sees | Must answer |
|---|---|---|
| Blind reader | public files only | What am I required to do? What is ambiguous or missing? Is the idea given away? |
| Domain checker | sources and numbers, not the author's working | Recompute every threshold. Do you agree? |
| Grader attacker | grader and answers | How could a wrong or faked answer pass? How could a right one fail? |
| Final judge | the rubric and all findings | Ship, repair or reject |

Any disagreement on a number or an ambiguity blocks shipping until resolved. Repairs are bounded, and no check is relaxed to make a task pass.

## 5. Handover to taskers: HANDOFF.md
- The idea, the trap, and why a working engineer meets it.
- **Dependency map:** each number, where it appears (prompt, handouts, gold, wrongs, checks, steps.md) and its source.
- Safe edits (wording, context) and edits that need `task check` (any number, requirement or file).
- What is unverified: hardware behaviour, estimated ranges, unseen grader format.
- Upload map, screen by screen.
- How to paste results back.

## 6. Learn from results
For every pasted result, label each failure: intended mistake, missing fact, faulty check, flaky hardware, budget, implementation slip. Keep per type:
- an idea ledger (used, passed, rejected, why), checked before proposing;
- a lessons file the author reads before the next task (what models solved easily, what the platform rejected).
