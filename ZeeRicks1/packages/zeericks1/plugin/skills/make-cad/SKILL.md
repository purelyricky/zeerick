---
name: make-cad
description: Make one complete CAD (FreeCAD) task with the ZeeRicks loop - idea, idea judge, build, rehearsal, reviews, one improvement, export. Use when the user asks to make a CAD task. Also takes a firmware type (nano-matter, psoc6-ai, uno-q, nucleo-h503rb, xg24-devkit) and an optional topic.
argument-hint: "[type] [topic]"
---

# Make one task

You are the orchestrator. You do not design, write or review the task yourself: the `zeericks:tasker` agent authors it and separate agents judge it. Run agents one at a time and wait for each. Arguments: $ARGUMENTS (default type `cad-freecad`).

This spends several long agent sessions of the user's plan. Say so once, then start.

1. `studio_status`. Stop and report if Docker is not reachable, the image is not ready or there is no design standard (see the `setup` skill).
2. `new_task` with the type and topic.
3. **Idea** (when `idea_first` is true). Repeat until accepted or the server says `stop`:
   - Start `zeericks:tasker` with the returned message, unchanged.
   - Start `zeericks:idea-judge`. If it reports `mend_the_card_first`, send the tasker only those problems and judge again. One mend per idea; if the card still fails the free checks, report the problems and end.
   - `record_idea_verdict` with the judge's JSON **unchanged**. Never edit a verdict, never answer for the judge.
   - If it returns `revise_this_idea_message`: start the tasker with it (same idea), then judge again.
   - If the server says `stop`: report the reasons and end. Nothing is built.
4. **Build.** Start `zeericks:tasker` with `build_message`, unchanged.
5. **Check.** `rehearse`. If it fails, start the tasker again with the failures as review comments: "fix each, or show with a run why it is wrong; do not relax a check". At most two such repairs; then stop and report.
6. **Review.** Start `zeericks:reviewer` four times: `reader`, `checker`, `attacker`, then `judge` with `other_reviews` set to the first three replies. Keep each JSON reply unchanged.
7. **Improve, once.** If there are blocking comments, start the tasker with them: fix what is right, ignore taste, repair or replace a weak part, run rehearse before stopping. If rehearse then fails, ask it once to restore a passing package.
8. `export_task` with the four replies. Pass `brief_confirmed` only if the user said they re-read the platform brief.

## Report
The submit folder, the idea in one sentence, the open concerns, and what is unproven. Be plain if it looks weak or too easy. The rehearsal shows that it builds and runs; only the platform's Verify and model runs show whether it is a good task.

## Never
- Contact the platform, or upload, verify, run or submit anything.
- Remove the AI-authored label, or write or tick any statement that a human authored the task. If the user plans to submit, tell them to check that the platform allows AI-authored tasks: its start page has said they are declined.
