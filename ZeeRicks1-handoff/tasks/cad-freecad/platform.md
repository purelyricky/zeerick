# CAD platform findings

Observed in the selected Hashlist task builder on 25 November 2026. The draft showed no task files, no prompt, no reference answer and an empty naive_a. The built-in examples belong to the builder's tutorial. No task contents were edited, verified or submitted.

| Section | Observed settings and migration instructions |
|---|---|
| Brief | 1.1 illustrates ten runs with one full pass and a range of partial scores. 1.2 walks through the prompt, container, gold/near misses, tests and result. 1.3 defines a run as one model in its own box and says Run also submits for review. |
| Build settings | FreeCAD · CLI, pre-created and locked. 2 CPU, 4 GiB memory, 8 GiB disk, 200 steps, 30-minute working time, 30-minute platform grader timeout, internet off. The CAD brief separately requires grading below 15 minutes. |
| Toolchain | Locked environment/Dockerfile uses the image below and WORKDIR /app. CAD brief supplies Debian, FreeCAD 1.1.4 via freecadcmd, and python3. |
| Environment | Add files under task/. They appear at /app/data/task/. Shell screen also mentions /app/files/ for non-text files. Probe actual mapping with a STEP before relying on the secondary path. ZIP upload unpacks in the box. The editor mentions optional private before/after scripts. |
| Prompt | Task title, optional agent/CONTEXT.md and agent/PROMPT.md. Current fields empty. |
| Golden set | Write private steps, select Python for references/gold.py, replace the default /app/answer.txt with /app/part.FCStd, then use Add a file or folder to add /app/part.py. Add at least two common mistake scripts or equivalent supported reference assets. |
| Scored steps | Add verifier files here. The screen says report.py writes /out/reward.json and the checks appear after Verify. Optional UI steps are unnecessary for custom CAD scoring unless the destination requires them. |
| Verify | Currently blocked by the empty prompt, gold and naive_a. SOUND checks separation against declared mistakes. Validate engineering soundness, accepted alternates and all numeric limits separately. |
| Run | Default screen initially displayed Kimi K3.1 Pro and Claude Opus 5.5, five trials each. On revisit it displayed a no-models-set state and an account notice that six trials could be sent. Confirm account capacity and model availability before relying on hosted execution. Run it and review submission were disabled pending Verify. |

Locked image reference
```text
ghcr.io/talentrator/dop-desktop:freecad-1.1@sha256:1ca6b6a0ec50bcb9bde404ada88895c3e75a7e8d56bdeed0ccd21be8a9d3674c
```

## What the worked examples teach

The live SOVD arbitration example places a symptom and bench log in the public prompt and data. The private reference contains the condition, arbitration window and sector count. The check uses a token test and two numeric bands (450–550 ms and 370–400 sectors). The displayed scores are 1.00, 0.33 and 0.67 for gold and the two near misses. A second tutorial grades a Blender chair via silhouette and surface distance. Borrow the artifact-scoring and separation pattern. CAD geometry must be judged against functional requirements, so visual similarity and distance to gold are unsuitable as acceptance checks.

The supplied author guide adds generic DOP examples. The instrument-data example splits measurements for partial credit, SQL gets replayed against a clean database, and the Vigenere counterexample withholds all credit until final completion. For CAD, use the custom geometry grader and the CAD brief's partial-credit rule. The generic Proof screenshot shows a zero-scoring wrong answer. CAD instead requires each realistic wrong design to miss exactly its named checks and score below 1.00.

## Runner contract to confirm

The attached author guide describes a generic DOP repo with task.json, environment and verifier Dockerfiles, agent prompt canaries, criteria/check IDs, primary_artifact and reward metadata. It gives these commands for that repository.

```bash
uv run dop new-task <task-id> --title "..."
uv run dop build workspace/<task-id>
uv run dop check-grader workspace/<task-id>
```

Treat the commands as conditional on access to the pinned DOP repo and its scaffold. Carry forward its prompt canaries if that scaffold provides them. Set primary artifact to the FCStd and declare the script separately. The guide names reward, strict_pass, info.checks and failed diagnostics and says infrastructure failures should exit nonzero without publishing a reward. Obtain the actual manifest schema, reference invocation, mounts, working directories, report keys and supported failure categories from the target template or a tiny adapter probe. Do not infer how gold runs from the generic /app/answer.txt placeholder. The CAD brief specifically puts gold's scene and rules generation in the grader image at build time. Preserve the supplied locked setup. For the separate project, explicit config can map to a different runner.

## Second pass: every screen of the open task (task-mwwgv188, 25 Nov 2026)

Read-only walk through all 19 screens. Nothing was typed, saved, verified or run. The draft is empty.

| Screen | What it showed |
|---|---|
| 1.1 | Ten example runs with scores from 0.00 to 1.00. A good task spreads the scores. Strong models should beat weak ones and gold should beat every common mistake. |
| 1.2 | The SOVD example. Container: `python:3.12-slim` pinned by digest, `WORKDIR /app`, `COPY environment/data /app/data`, 1 CPU, 2 GiB, 900 s, 40 steps, network off. Gold 1.00, naive_a 0.33, naive_b 0.67, "separation 0.33 · sound". Checks are ranges (`window_ms` 450–550, `sectors` 370–400) plus a contains test on the condition. |
| 1.3 | A run is one model in its own box. The grader scores what it leaves. Pressing Run also hands the task in for review. |
| 2.1–2.4 | Pre-created and locked: FreeCAD · CLI, `ghcr.io/talentrator/dop-desktop:freecad-1.1`, 2 CPU, 4 GiB, 8 GiB disk, grader timeout 30 min, 200 steps, 30 min working time, internet off. `environment/Dockerfile` is locked. |
| 3.1 | Empty file tree. Buttons: Upload files, Upload folder, New file. A `.zip` is unpacked. Files go in `task/` and appear in `/app/data/task/`. Optional hidden scripts before and after the model. |
| 4.1–4.3 | Task title, `agent/CONTEXT.md` (optional), `agent/PROMPT.md`. Put in: the problem, how often, when. Leave out: the cause, the answer, your method and anything hinting at grading. |
| 5.1 | `references/steps.md`, "One step a line, up to twenty. They become your scored steps." Notice: "No AI-generated steps." |
| 5.2 | Answer = files, or folders ending in `/` (sent without build output). "Add a file or folder". `references/gold.` with extension txt, md or py. Default text says a Python script that writes `/app/answer.txt`. |
| 5.3 | "A full answer with one common mistake in it. One mistake per answer." `references/naive_a.py`, "Add another common mistake". |
| 5.4 | `verifier/` "Add a file". "report.py scores the answer and writes /out/reward.json". "Its checks are the steps. Listed after Verify runs." Two groups: 1 PROMPT steps (optional) and 2 END RESULT. |
| 6.1 | Verify listed three blockers: empty prompt, no correct answer, naive_a empty. |
| 7.1 | Default run: Kimi K3.1 Pro and Claude Opus 5.5, 5 trials each, 10 runs. 7.2 Run and 7.3 Running were not opened. |

Implications for ZeeRicks1:

- The answer set for this task is `/app/part.FCStd` and `/app/part.py`. The UI default `/app/answer.txt` must be replaced.
- The generic text on 5.2 says gold is a script that writes the answer. For CAD, `gold.py` runs in the grader image at build time and builds the part, the scene and `rules.json`. Confirm this with a tiny probe before relying on it.
- Steps and checks are linked by name. Keep one ID per requirement across `steps.md`, `grade.py` output and `report.py` output.
- Only upload paths and the Verify result are visible in the UI. Everything else in this bundle is local proof.

## Image note

The package page (github.com/orgs/talentrator/packages/container/package/dop-desktop) is public and lists tags freecad-1.1, blender-5.2, kicad-10, rtl-bookworm and bookworm. `freecad-1.1` was republished about 7 hours before this note, so the digest recorded above may be stale. Pull by tag, record the digest, and verify against the platform's own build before trusting local proof.

## Run screens (third pass)

7.2 Run: "Verify the task first. Running it also sends it for review." 7.3 Running: Title, Runs, Grader ("not verified"), Payment $300, and a Submit for review button that stays disabled until verification. Verify and Run are therefore the platform's own gates. The harness prepares the package and never presses them. The image-pinning note above is optional background: the lean gate does not require pulling the image.

## The verifier image (from a Verify on task-mwwgv188, pasted by the operator 2026-11-26)
The platform's check failed with BUILD_FAILED and printed its build steps:

```dockerfile
FROM ghcr.io/talentrator/dop-desktop:freecad-1.1@sha256:1ca6b6a0ec50bcb9bde404ada88895c3e75a7e8d56bdeed0ccd21be8a9d3674c
COPY verifier/ /tests/
COPY references/gold.py /tests/gold.py
RUN test -s /tests/grade.py && test -s /tests/report.py
RUN mkdir -p /app /tests/hidden && python3 /tests/gold.py && mv /app/part.FCStd /tests/hidden/truth.FCStd && mv /app/scene.FCStd /app/rules.json /tests/hidden/ && rm -rf /app && mkdir -p /app /out
```

`gold.py` runs there with no handouts and must write `/app/part.FCStd`, `/app/scene.FCStd` and `/app/rules.json`. This confirms the image digest and settles item 1 of the earlier unknowns. How grading is started inside the image was not shown.

## Second Verify (task-mwwgv188, pasted by the operator 2026-11-26)
Both images built; gold.py exited 0 in the runtime box; the grader ran. All scored 0.00 with the message to write the answer to /app/answer.txt: screen 5.2 still listed the default path, so part.FCStd was not collected. The check also builds its own cases from gold (another notation, an empty answer, an untouched box) and flags a prompt path that the box does not hold (ignorable when the model creates it).
