# Start here: make ZeeRicks1 work as a tasker

Read in this order: `TASKER-AGENT.md` (main design), `TASKER-KIT.md`, `DELIVERY.md`, `ACCEPTANCE.md`, `STANDARDS.md`, `GRADER-FORMAT.md`, `AUTHORING-QUALITY.md`, `VERIFICATION.md`, then `../ZeeRicks1/docs/ZEERICKS1.md`. Where files disagree, the earlier one in this list wins. Never print or copy keys in `../pinecone.md`. Never contact dop.hashlist.com.

1. Run the tests and record the baseline. Say what of the current build you keep and what the agent design replaces.
2. Answer the review in ACCEPTANCE.md (the steps in prompts/35). Reproduce, fix, prove by running.
3. Build the tasker agent for CAD: the agent definition, its box shell, library and web tools, return form, notebook, budget; and the reviewer it cannot edit. `make` drives it.
4. Put the tasker principle and the eight working steps into the workspace `AGENTS.md` template and the agent prompt, so they apply to every type and session.
5. Run one real CAD task to `submit/`, then run the exported files yourself as uploaded. Stop and report if it cannot finish.
6. Only after that, add the five firmware types (prompts/30, `tasks/`).

Ask the operator before pulling an image or downloading any file, naming source and size. Commit locally as the operator's own commits, no AI co-author trailer. No push.

Final report: what works, shown by a run; what was NOT RUN and why; what you need from the operator.

Also build `zeericks1 setup` and make `zeericks1 make <type>` self-contained, ending in `submit/` plus `CHECK.md`, as in the last section of TASKER-AGENT.md. Everything a type needs from this bundle is packaged into the studio; `make` never asks the operator for it.

The operator supplies no documents. `setup` fetches the sources in STANDARDS.md (listing them with size for one approval), runs the 20-card page check itself against the page pictures, and records that a model did it. Firmware verifiers follow GRADER-FORMAT.md and are marked `verifier_input: assumed`.
