# Delivery rule: nothing leaves ZeeRicks1 that it has not run

If you are asked for a Python script, you run it before handing it over. The same holds here. **Every file in a package has been executed, in the platform's own environment, the way the platform will execute it.** A model reading a file and judging it correct does not count. What cannot be run is listed as NOT RUN, with the reason, and the package is not called complete.

## Every field of the builder (all six types)

The package holds `form.json` with every field below: a value or file, or `"not used"` with a reason. A missing key fails the export.

| Screen | Field | ZeeRicks1 outputs | Proven by |
|---|---|---|---|
| 3.1 | Task files (`task/`, seen as `/app/data/task/`; non-text also `/app/files/`) | handouts or starter project, evidence | listed from inside the container; flat, never nested; every named file exists |
| 3.1 | `hooks/setup.sh` (optional) | script or "not used" | run as root in the workdir before anything else; exit 0 |
| 3.1 | `hooks/teardown.sh` (optional) | script or "not used" | run after gold and after each wrong; exit 0; produces the answer |
| 4.1 | Task title | one line | present |
| 4.2 | `agent/CONTEXT.md` (optional) | file or "not used" | leak scan |
| 4.3 | `agent/PROMPT.md` | file | leak scan; every path it names exists in the container; every output it asks for is an answer path |
| 5.1 | `references/steps.md` | one step per line, at most 20, plus the note the brief requires | line count; step names match check names |
| 5.2 | Answer paths (replace `/app/answer.txt`; a folder ends in `/` and goes without build output) | list | after gold runs, every path exists |
| 5.2 | `references/gold.py` (type txt, md or py) | script | executed in a fresh container; scores 1.00, or builds (firmware) |
| 5.3 | `references/naive_a.py`, `naive_b.py`, ... (.py or .txt) | one mistake each | executed the same way; fails exactly its named checks |
| 5.4 | `verifier/` files; `report.py` writes `/out/reward.json` | files | executed on gold, each wrong, missing and broken answers |
| 5.4 | Scored steps (optional): statement, checked by "a check in your report" or "the judge reads it", and "mistakes that get it wrong" | list or "not used" | each named check exists in `reward.json`; the named mistakes really fail it |

Hooks, as the screen describes them: both are hidden from the model and run as root in the workdir. Gold and every wrong run through them too. A failing setup stops the run as an error; a failing teardown scores 0. Files setup makes under the workdir belong to the model's user. If teardown writes the answer file, write the references as scripts that change what teardown packs.

Defaults that must not survive: the answer `/app/answer.txt`, an empty `naive_a`, and the placeholder text in any field.

## The rehearsal (replaces any local gate that passes variables or paths the platform will not)

1. Use the image by the digest the task's own build screen shows. Record it. A different local digest fails the rehearsal.
2. Run the image's smoke test where it has one.
3. Fresh container, `--network none`, the task's CPU and memory. Copy the package to the same paths the platform uses. **Set no `ZR_*` variable.**
4. setup.sh, then gold.py, then teardown.sh. Collect the answer paths.
5. Grade in a second fresh container that never saw the first.
6. Repeat 3 to 5 for each wrong. Then grade a missing answer, an unopenable one and a faked one.
7. Run the gold grade a second time: identical result.
8. Write `evidence/rehearsal.log` with every command, exit code, digest and time, and copy the summary into `form.json`.

Export is refused unless the rehearsal passed on the exact bytes being exported (compare hashes). A tasker's edit invalidates it; `task check` reruns it.

## What can and cannot be run

| | CAD | Firmware |
|---|---|---|
| Build gold and wrongs | yes, FreeCAD image | yes, board image |
| Grade them | yes | on saved or hand-written transcripts only; the bench's input to `report.py` is assumed (GRADER-FORMAT.md) |
| Behaviour on hardware | not applicable | **no**, unless the board is on the desk |
| Platform Verify and models | no, the team does this | same |

## Prerequisites (`zeericks1 doctor --type T` reports each; `make` refuses without them)
Docker running; the type's image at the right digest; its smoke test passed; Python; `uv`; library ingested and its spot check recorded; model key. Firmware also needs the grader format. Never pull an image or download an SDK without asking the operator: report its name and size.
