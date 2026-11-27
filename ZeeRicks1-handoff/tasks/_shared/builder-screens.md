# Builder screens shared by all five firmware briefs

Captured 2026-11-26 from the drafts listed in ../README.md. Summarised in our own words. Nothing was typed, uploaded, verified or run.

| Screen | What it shows |
|---|---|
| Before you start | "Writing a task" notice. No checkbox or terms to accept. States that tasks, environments and gold answers must not be made with ChatGPT, Claude or other AI, and that AI-generated tasks are rejected (images/before-you-start-notice.jpg) |
| 1.1 to 1.3 | Same generic pages as the CAD brief. The worked example is the SOVD diagnostic one. **There is no firmware worked example** |
| 3.1 Files | One locked file, `/app/data/README.md` (facts per board in each box.md). Yours go in `task/`, seen as `/app/data/task/`. Non-text files in `/app/files/`. Optional hidden scripts before and after the model |
| 4.1 to 4.3 | Task title, optional `agent/CONTEXT.md`, `agent/PROMPT.md`. Put in the problem, how often and when. Leave out cause, answer, method and grading hints |
| 5.1 | Your steps, one per line, up to 20, `references/steps.md` |
| 5.2 | Answer = files, or folders ending in `/` (sent without build output). Default `/app/answer.txt` **must be replaced** with the sketch or project folder, for example `/app/mysketch/`. `references/gold.` txt, md or py |
| 5.3 | `references/naive_a.py`, one mistake per answer. The brief allows at most three wrong solutions |
| 5.4 | Upload under `verifier/`. `report.py` writes `/out/reward.json`. Checks are listed only after Verify |
| 6.1 | Empty draft lists three blockers: empty prompt, no correct answer, empty naive_a |
| 7.1 | "Optimised run": Kimi K3 twice, then Claude Opus 5.5, then Qwen3.8 Max, in stages, any model with varying scores topped up to 6. 2 to 18 runs |
| 7.3 | Payment $150, grader "not verified", Submit for review disabled until Verify passes |

**Contradiction to keep in mind:** the dashboard card says "6 trials, 1 model", while screen 7.1 shows the three-model staged run.

## Not seen anywhere
The verifier's input format, how the bench hands serial text to `report.py`, timeouts for the serial capture, how stdin commands are sent, any example task, any numeric acceptance threshold.
