# ZeeRicks1 commands

## Usual order

First time: `/connect` → `/models` → `/setup`
Every task: `/make TYPE` → upload what is in `submit/<task>/` → `/revise TASK` if the platform complains

## Make a task

| Command | What it does | Use it when |
|---|---|---|
| `/make TYPE` | Makes one task and puts what you upload in `submit/<task>/`. Types: cad-freecad, nano-matter, psoc6-ai, uno-q, nucleo-h503rb, xg24-devkit | You want a new task. A topic is optional: `--topic "..."` |
| `/revise ID` | Records the platform's Verify or Run message and repairs the task from it | The platform reported a problem |

## Review and ship

| Command | What it does | Use it when |
|---|---|---|
| `/tasks` | Lists every task, where it stopped and what it cost | Picking up where you left off |
| `/explain ID` | Explains the idea, the standard, the numbers and the rehearsal results | Before you trust a task |
| `/package ID` | Zips `submit/<id>/`. Refuses fixture runs and drafts | You want one file to send on |

After a tasker edits files in `submit/<id>/`, run `zeericks1 task check ID`.

Verify, Run and Submit on the platform are yours to press. No command does them.

## Library

| Command | What it does | Use it when |
|---|---|---|
| `/library QUESTION` | Searches the books and standards and answers with page citations | You want to know something |
| `/books FILE DOMAIN` | Adds a book, converts and indexes it. With nothing after it, lists the books | You have a new book |
| `/ingest` | Converts and indexes every source in `sources.json` | You edited `sources.json` |
| `/spotcheck` | Walks through 20 rule cards against their pages | You want a person, not a model, to have checked them |

## Setup

| Command | What it does | Use it when |
|---|---|---|
| `/setup` | Lists what is needed with source and size, asks, fetches, ingests, smoke-tests | First time, or a new task type |
| `/ready` | `doctor` and `status`, explained | `/make` says blocked |
| `/selftest NAME` | Live check of `freecad`, `jev`, `research`, `make` or `all` | You changed that piece |
| `/connect`, `/models` | Sign in and choose the model the tasker uses | First start, or you want another model |
| `/guide` | This page | You forget a command |

## Money

`limits` in `zeericks1.json` cap steps, ideas, repairs, model calls, minutes and `max_tokens`, one ceiling per task that a resume does not reset. The checks and the rehearsal cost no model calls. `improve: false` in `zeericks1.json` skips the self-review and improving session.
