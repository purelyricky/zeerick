// Must be the first import of index.ts. bin/zeericks1.cjs starts Bun inside packages/cli so bunfig.toml's preload
// applies; this puts the process back in the directory the operator ran the command from.
//
// Child processes (the background server the TUI starts) inherit the caller's directory, where Bun would not find
// bunfig.toml, so the preload is also handed to them through BUN_OPTIONS with an absolute path.
const caller = process.env.ZEERICKS1_CALLER_CWD
if (caller) {
  const preload = Bun.resolveSync("@opentui/solid/preload", process.cwd())
  if (!process.env.BUN_OPTIONS?.includes("@opentui/solid")) process.env.BUN_OPTIONS = `${process.env.BUN_OPTIONS ?? ""} --preload ${preload.replaceAll("\\", "/")}`.trim()
  process.chdir(caller)
  delete process.env.ZEERICKS1_CALLER_CWD
}

export {}
