---
name: hashlist-task
description: Author or revise a complete Hashlist task-builder task (benchmark task with prompt, handouts, correct answer, wrong answers and grader) for CAD/FreeCAD, Zephyr on Renode, real-board firmware (NUCLEO, UNO Q, Nano Matter, xG24, PSoC 6), timing constraints (SDC/OpenSTA) or CalculiX FEA, packed one folder per builder screen. Use when asked to make, create, build, fix, harden or revise a Hashlist/DOP task, or when platform feedback such as "too easy", Verify or Run scores, or a reviewer's comments is pasted.
---

# Hashlist task authoring

You write one task end to end, as a senior engineer who has written many: decide quickly, build the correct answer first, prove each intended mistake costs a check, and hand over a packed folder. No model grades anything locally; the platform's Verify and Run are the test, and their results come back to you.

All commands are `python3 <skill>/scripts/zr.py <command>`, run from the workspace folder (tasks, packed output, idea ledger and lessons live there; set `ZR_HOME` to use another folder). `<skill>` is this skill's folder. Plain Python, no model calls, no network.

## New task ("make a CAD task", "new renode task", ...)
1. `zr new <type> [--board B]` with type `cad`, `renode`, `board` (boards: `nucleo`, `unoq`, `nano-matter`, `xg24`, `psoc6`), `sdc` or `calculix`. Read the files it prints, once: [reference/RULES.md](reference/RULES.md), [reference/METHOD.md](reference/METHOD.md), then the type's BRIEF, PLAYBOOK, SEEDS and lessons. For CAD also read `types/cad/EXAMPLES.md`. Then `zr ledger --type <type>`.
2. **Idea** (about 8 tool calls at most): pick a seed or a failure you know from practice that is not in the ledger. Write `IDEA.md`: the `Idea:` line, three candidates with the strongest objection to each, the self-check. If the library tools are available (`research_search`, `research_read`, `research_page`), use them to quote the deciding clause from the standard; otherwise open the public source. Never invent a clause, register or value.
3. **Beliefs** (CAD, CalculiX, SDC; recommended for the others): write `references/beliefs.py` from the kit's template and run `zr beliefs <id>`. Tune the data until gold passes, each wrong belief fails its own check clearly, valid variants pass and every limit binds. This step decides whether the task is worth building.
4. **Build**: preferably from one `build/generate.py` that writes handouts, gold, naives, variants, grader constants and prompt (relative paths only). Gold computes its answer from data. Handouts carry inputs, never results; list every derived value in `meta/derived.json`. Fill the kit's grader; reuse its measuring code.
5. **Check**: `zr check <id>` until no FAIL (at most 3 rounds). Boards: `zr selftest <id>`. Optionally `zr rehearse <id>` once if docker and the type's image are present.
6. **Pack**: `zr pack <id>`. Report in five lines: the submit path, the idea, the derived values, what each wrong answer fails, what is unproven.

## Revise ("the reviewer says...", Verify or Run scores, an old submit folder)
Follow [reference/REVISE.md](reference/REVISE.md). In short: confirm which task; `zr import <folder>` for an old submit folder; `zr revise <id> --review <file>`; `zr result <id> --model <m> --scores <s1,s2,...>` for run scores; fix by class (too easy → inputs instead of results, more coupled decisions; broken → cause; unclear → words); `zr beliefs`, `zr check`, `zr pack`; `zr lesson <type> "..."`.

## Keep it cheap
One session, no sub-agents. Read each reference file once. Never print a file you just wrote; never `cat` more than about 150 lines; `grep -n` and `sed -n` instead. Pipe builds and runs through `tail -n 40`. Do not read SDK or Zephyr trees wholesale. Drop an idea that fails its own self-check instead of polishing it.

## Never
- Contact dop.hashlist.com, or upload, verify, run or submit anything. People do that.
- Put ZeeRicks, Claude, an agent or a tasker in any uploaded file, or claim a human authored the task. Packages are labelled AI-authored in their READ-ME.
- Reuse a ledger idea, a platform accepted example, a public task or a vendor sample.
- Relax a check to make something pass.
