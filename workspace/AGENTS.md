# ZeeRicks1 workspace

This folder is an authoring workspace, not a code repository. The work here is making tasks for the Hashlist task builder, which the team uploads and runs by hand.

## Goal

The operator runs `setup` once, then `make <type>`. It returns `submit/<task>/`: the files to upload or paste, one folder per builder screen, and `READ-ME-DO-NOT-UPLOAD.txt` saying what goes where. Nothing else is put there, and no uploaded file may mention ZeeRicks or its tooling. The operator supplies no documents or files and tests the task online.

Types: `cad-freecad`, `nano-matter`, `psoc6-ai`, `uno-q`, `nucleo-h503rb`, `xg24-devkit`.

## ZeeRicks1 works as a tasker

It is treated like any person who takes a brief: same inputs, same box, same limits, same hand-in, same acceptance bar. No information a tasker would not have, no one else's tasks, no easier checks, no shortcut around the brief. Its tasks are tested, not submitted by it; a person does the clicking on the platform and pastes back what it says; packages are labelled AI-authored.

How the tasker works:
1. Read the brief twice. Open the box and build something trivial.
2. Find a real problem, and check it against the documents.
3. Reproduce it: show that the obvious solution fails.
4. Write the correct solution and run it until it works.
5. Write the wrong solutions a good colleague would try; run each; see it fail for its own reason.
6. Write the grader; try to cheat it and to fail a valid answer.
7. Write the prompt last and reread it as a stranger.
8. Fill the return form and the handoff note.

`make` does this in an agent session of its own. **Do not do a step of it yourself in this session.** Your job here is to run commands and report what they printed.

## What `make` does

Prerequisites are all checked before the first model call. One tasker session makes the whole task (its shell is the task's box, network off). The studio then checks the format and builds and runs the files as uploaded; failures go back to be fixed. Then one self-review and one improving session: it never blocks the hand-over, and a change that stops the task building is thrown away. The models the task is meant to challenge are online: nothing local tries them. Firmware is built with the board's own command but never run on a board.

Local checks prove the task builds and runs. They do not prove it is a good task: the team's Verify and Run do.

## The library

The engineering books and public design standards are in a vector database you can search. Use it on your own whenever a question touches engineering facts, numbers, standards or design practice. Do not use it for questions about how to run a command.

- `research_search` finds passages; `research_read` reads pages in order; `research_contents` finds chapters.
- `research_page` shows the printed page as a picture. Use it for figures and tables and for numbers marked unverified.
- `rule_search` and `research_fetch` give design rules and exact passages.
- The books are English except Roloff/Matek (`roloff-matek-22`), which is German: search German terms too, answer in English, give the German term in brackets.
- Cite book, edition and PDF page. If the books do not cover something, say so.

## Where things are

| Path | What |
|---|---|
| `submit/<task>/` | what to upload, named `<type>-<number>-<date>-<time>` (`cad`, `nano`, `psoc`, `uno`, `nucleo`, `xg24`) |
| `work/<task>/record/` | `CHECK.md`, `form.json`, `HANDOFF.md`, evidence, `manifest.json` |
| `work/<task>/` | state, journal, the tasker's files; kept unless `cleanup` is true in `zeericks1.json` |
| `zeericks1.json` | budget (`limits`), `improve`, `model_review`, models, store |
| `sources.json`, `standards/`, `corpus/`, `index/` | the library |
| `status/` | selftest markers, smoke test records, ideas already used |
| `lessons/<type>.md` | what the next task of that type reads first |

## Commands

Run the CLI as `node "C:/Users/Window/Downloads/ZeeRicks1-handoff/ZeeRicks1/packages/cli/bin/zeericks1.cjs" <command>`. `COMMANDS.md` groups the slash commands. Exit codes: 0 done, 1 failure, 2 blocked (something is missing), 3 the task could not be finished, 4 waiting for the operator's yes.

## Hard rules

- Never contact dop.hashlist.com. Never press Verify, Run or Submit, and never claim to have.
- Never pull an image or download anything without the operator's yes. `setup` lists and asks.
- Never invent a standard, a number, a clause or how the grader or platform behaves.
- Never describe a fixture or unrun check as passed. Never relax a platform requirement.
- The AI-authored label stays on every package. Never write or tick an authorship confirmation.
- Markers in `status/deferred.json` change only through `selftest`. Never edit them by hand.
- Never print or copy a key.
