# Apply the current design to ZeeRicks1 and bring the docs up to date

You are working on ZeeRicks1, our task-authoring studio, which is already partly built. You are in the handoff folder. The code is in `../ZeeRicks1/` (branch `zeericks1`, pipeline in `packages/zeericks1`), the operator workspace in `../workspace/`, and keys in `../pinecone.md` (read at runtime only; never print or copy them).

## What we want
The operator types `zeericks1 setup` once, then `zeericks1 make <type>`. ZeeRicks1 works like a human tasker who was handed the brief: same inputs, same box, same limits, same hand-in, same bar. It returns what to submit and what to check. The operator supplies no documents or files. The team runs the tasks online by hand; ZeeRicks1 never contacts dop.hashlist.com and runs no model trials of its own.

## Read first
`TASKER-AGENT.md` (main design), `TASKER-KIT.md`, `DELIVERY.md`, `ACCEPTANCE.md`, `GRADER-FORMAT.md`, `STANDARDS.md`, `AUTHORING-QUALITY.md`, `VERIFICATION.md`, then `../ZeeRicks1/docs/ZEERICKS1.md`. Where two files disagree, the earlier one in this list wins. Older files hold superseded text.

## Do, in order
1. Run the tests and record the baseline. Check `git log` and `git status` first and keep any work you did not make.
2. Treat `ACCEPTANCE.md` findings 1 to 17 as code review comments. For each: reproduce it by running something, fix it, show the run that proves it, and answer "fixed", "wrong, because" or "blocked, because". Reading code is not proof.
3. Build the tasker agent for CAD as `TASKER-AGENT.md` describes: a shell inside the task's box, the library and web tools, the return form, a notebook, a budget, and a reviewer the agent cannot edit. It must iterate by running its own work, not generate everything in one shot.
4. Build the delivery rule: the rehearsal runs the exported files as uploaded, and export is refused without it. Fill `tasks/cad-freecad/return-form.json` as `form.json` and write `CHECK.md`.
5. Build `setup`: list every image, standard and document with source and size, ask once, fetch, hash, ingest, run smoke tests. Do the 20-card page check yourself against page pictures and record that a model did it.
6. Run one real CAD task to `submit/`. If it cannot finish, stop and say where and why.
7. Only after step 6 succeeds, add the five firmware types from `tasks/` (see `prompts/30-extend-task-types.md`), with `verifier_input: assumed` and `hardware_verified: false`.

## Update the docs
When the code is settled, make the documents say one thing each:
- Merge the handoff specs into the fewest files that cover: design, per-type facts, delivery and acceptance, sources, grader format. Remove superseded text and the "this replaces that" notes. Move retired files into `archive/` instead of deleting them.
- Keep the platform facts, dates, image digests, source addresses and the operator statement in `VERIFICATION.md` exactly.
- Update `../ZeeRicks1/docs/ZEERICKS1.md`, the workspace `AGENTS.md` and `COMMANDS.md` templates, slash commands and `README.md` to match the code as it now runs. `init` never overwrites workspace files: say which the operator must delete and recreate.
- Leave one start command in `README.md`.
- Document only what you have run. Mark the rest as not built or NOT RUN.

## Rules
- Ask before pulling an image or downloading anything.
- Never mark a check passed from a fixture, relax a platform requirement, or invent a standard, number or grader behaviour.
- Keep the AI-authored label on every package. Never write or tick an authorship confirmation.
- Commit locally in small slices as the operator's own commits, with no AI co-author trailer. No push.
- If your context runs low, write where you are into `PROGRESS.md` and continue from it.

## Final report
One line per finding with its answer and proof; what `make` produced and where; the docs now in the folder; what was NOT RUN; and what only the operator or the team can supply.
