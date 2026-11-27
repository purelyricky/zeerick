# Extend ZeeRicks1 with five firmware task types

ZeeRicks1 is already built for CAD tasks. Add task types `nano-matter`, `psoc6-ai`, `uno-q`, `nucleo-h503rb` and `xg24-devkit`, so that `zeericks1 make --type TYPE [--topic TEXT]` authors a package end to end.

Where things are (paths from the handoff bundle):
- `../ZeeRicks1/` the fork, branch `zeericks1`; pipeline in `packages/zeericks1`; read `../ZeeRicks1/docs/ZEERICKS1.md` first.
- `../workspace/` the operator workspace. `../pinecone.md` holds keys: read at runtime only, never print or copy.
- Specs: `DEFERRED.md`, then `tasks/README.md`, `tasks/_shared/contract.md`, `tasks/_shared/builder-screens.md`, and each `tasks/<type>/` folder (README, brief, box, books, environment/Dockerfile, images).

Also read `DELIVERY.md` and each `tasks/<type>/REVIEW.md`: they are review comments to answer, and nothing is delivered that has not been run. Every builder field goes into the author instructions and `form.json`.

ZeeRicks1 works as a tasker: read `TASKER-KIT.md`. Each type is given the inputs in section A and returns `tasks/<type>/return-form.json` filled as `form.json`.

Work in this order:
1. Run the existing tests and record the baseline. Trace which parts of the stages, prompts, verifier, gate, export, config, CLI, MCP tools and slash commands assume CAD. Write the list down before editing.
2. Add the task-type registry and move CAD behind it with no change in behaviour. All existing tests pass before you go on.
3. Allow several library domains per type. Extend `sources.json`, `books add --domain` and the search tools. Do not re-index or delete the existing `cad` namespaces.
4. Add the shared firmware stages from tasks/_shared/contract.md, then the five types. Build `nucleo-h503rb` first (serial input gives the strongest checks), prove it end to end, then add the others.
5. Add the firmware capability, `doctor` lines and `selftest` markers (`toolchain-<type>`, `library-<type>`), all `pending` until a selftest passes. If a toolchain or document is missing, `make` stops and names it. Do not download vendor SDKs or documents without asking the operator.
6. Add `types`, `make --probe`, the `bench` setting (default `none`) and the verifier defences against hard-coded output.
7. Update `/make`, `/ready`, `/explain`, AGENTS.md and COMMANDS.md for types. `init` never overwrites existing workspace files, so say which the operator must delete and recreate.

Rules:
- Build commands and box contents are in each box.md. Compile in the pinned image; test that it can be pulled first and report if not. The grader format has not been seen. Do not invent it. Use the neutral check spec and leave the platform adapter explicitly unavailable until the operator supplies the real files.
- Never claim a package works on hardware without a pasted bench result. Default label: `hardware_verified: false`.
- Never author firmware that touches option bytes, protection levels or anything that survives a mass erase.
- Never press Take this brief, Verify, Run or Submit. Keep the AI-authored label.
- Verify document numbers and revisions before relying on them; each books.md says which are unconfirmed.
- Commit locally in small slices, as the operator's own commits with no AI co-author trailer. No push.

Final report: commits, what `make --type` produced for each type (fixture runs labelled as such), which markers are pending, and the exact files and toolchains the operator must supply.
