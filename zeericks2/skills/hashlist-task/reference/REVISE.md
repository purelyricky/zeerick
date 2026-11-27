# Revising a task from platform feedback

1. **Which task?** The operator's ID and the review text pointed at different tasks once. If the review names a title or a file that does not match the task, ask before editing.
2. Bring it in: `zr revise <id> --review <file>` (or `-` and the text on stdin). An old submit folder (screens `3-task-files/`, `4-prompt/`, `5.x-*/`): `zr import <folder>` first. Scores from a Run: `zr result <id> --model <m> --scores ...`.
3. Read only: the review, `IDEA.md`, `HANDOFF.md`, `meta/derived.json`, `references/beliefs.py` if any, and the files the review names.
4. Classify each point:
   - **Too easy** (every model passes): find what the solver was handed that it should have derived. Replace those numbers with the real inputs (the part model, the cable or hardware specification, the installation geometry, the standard). Add decisions that couple (METHOD.md §1). Keep the existing checks, now on derived values. Update `beliefs.py`, run `zr beliefs`, regenerate.
   - **Too hard / no run passes**: look for a requirement the solver cannot read, an ambiguous word, or a grader that rejects a valid design. Add a valid variant that reproduces it.
   - **Broken** (gold not 1.00, unopenable handout, empty STEP): fix the cause, not the symptom; read the file back.
   - **Unclear wording**: fix the words; numbers unchanged.
5. Keep gold deterministic; each naive must still lose a checked value; never relax a check to make something pass.
6. `zr check` → `zr pack` (packs as the next version). `zr lesson <type> "<what this review taught>"`.
7. Tell the operator what changed for each review point, and what still needs a Verify.
