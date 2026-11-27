# Code review: changes requested on ZeeRicks1

This is a review of your work. Read `ACCEPTANCE.md` (the review) and `DELIVERY.md` (the delivery rule), then `../ZeeRicks1/docs/ZEERICKS1.md`. They win over older specs. Never print or copy keys in `../pinecone.md`.

1. Run the tests and record the baseline.
2. Take findings 1 to 17 as review comments. For each: reproduce it by running something, fix it, show the run that proves the fix, and reply "fixed", "wrong, because ..." or "blocked, because ...". Reading the code is not proof.
3. Build the DELIVERY.md rehearsal and `form.json`, and make export depend on them.
4. Add every builder field from DELIVERY.md to the author instructions in `packages/zeericks1/prompts/` and `src/prompts.ts`, so the model produces each one or says "not used" with a reason.
4b. Read `TASKER-KIT.md`. Export must fill `tasks/cad-freecad/return-form.json` as `form.json` and refuse an incomplete one. If the operator has supplied the `dop` repository, also run its `dop build` and `dop check-grader` on the package.
5. Make `doctor` report each prerequisite. Do not pull images or download anything without asking.
6. Run one real `make` through to `submit/`, then run the exported package yourself, as uploaded. Report where it stops if it does not finish.

Final answer: one line per finding with its reply and proof, the fields in `form.json`, and what was NOT RUN. Commit locally as the operator's own commits, no AI co-author trailer. No push. Never contact the platform. Run this before prompts/40 and prompts/30.
