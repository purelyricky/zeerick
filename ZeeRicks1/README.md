# ZeeRicks1

Type `make a task`. ZeeRicks1 picks a case from your engineering books and standards, builds the part and grader with FreeCAD, reviews its own work, and writes a `submit/<task-id>/` folder you upload by hand. It is a terminal app with model chat (local models, ChatGPT, Anthropic and other providers) plus the task pipeline.

```bash
node packages/cli/bin/zeericks1.cjs init .      # once, in your workspace folder
node packages/cli/bin/zeericks1.cjs             # the terminal UI
node packages/cli/bin/zeericks1.cjs make a task about bolted joints
```

Full guide: [docs/ZEERICKS1.md](docs/ZEERICKS1.md). Origin and licence: [UPSTREAM.md](UPSTREAM.md) and [LICENSE](LICENSE).
