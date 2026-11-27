#!/usr/bin/env node
// ZeeRicks1 development launcher: runs the fork from source with Bun. A compiled distribution is not produced yet;
// see docs/ZEERICKS1.md.
//
// Bun reads bunfig.toml (the @opentui/solid preload the TUI needs) only from its own working directory, so Bun starts
// in packages/cli and src/zeericks1-cwd.ts moves back to the caller's directory before anything else loads. The
// workspace, the TUI's start directory and relative paths therefore all behave as if you ran the command in place.
const { spawn } = require("child_process")
const fs = require("fs")
const path = require("path")

// npm installs Bun as bun.cmd plus node_modules/bun/bin/bun.exe. Find that exe so no shell is needed.
function findBunExe() {
  for (const dir of (process.env.PATH || "").split(path.delimiter)) {
    for (const rel of ["bun.exe", path.join("node_modules", "bun", "bin", "bun.exe")]) {
      const p = path.join(dir, rel)
      if (dir && fs.existsSync(p)) return p
    }
  }
}

const cliDir = path.join(__dirname, "..")
const entry = path.join("src", "index.ts")
const env = { ...process.env, ZEERICKS1_CALLER_CWD: process.cwd() }
// The TUI's background server exports BUN_OPTIONS=--preload <solid preload> for its own children. Here bun starts in
// cliDir, where bunfig.toml already supplies that preload, and `bun run` rejects the duplicate flag and prints its usage
// text instead of running. Drop only that preload entry and keep anything else the user set.
const options = (env.BUN_OPTIONS ?? "").replace(/--preload[= ]\S*@opentui\S*/g, "").trim()
if (options) env.BUN_OPTIONS = options
else delete env.BUN_OPTIONS
const args = ["run", entry, ...process.argv.slice(2)]

// `bun` is a .cmd shim on Windows installs from npm, which Node cannot spawn directly. Try, in order: BUN_EXE, the
// real executable found on PATH, the plain name, and finally the shell.
const candidates = [
  { cmd: process.env.BUN_EXE, opts: {} },
  { cmd: process.platform === "win32" ? findBunExe() : undefined, opts: {} },
  { cmd: "bun.exe", opts: {} },
  { cmd: "bun", opts: {} },
  ...(process.platform === "win32" ? [{ cmd: "bun", opts: { shell: true } }] : []),
].filter((c) => c.cmd)

function start(i) {
  const { cmd, opts } = candidates[i]
  const quoted = opts.shell ? args.map((a) => `"${String(a).replace(/"/g, '\\"')}"`) : args
  const child = spawn(cmd, quoted, { stdio: "inherit", cwd: cliDir, env, ...opts })
  child.on("error", (e) => {
    if (i + 1 < candidates.length) return start(i + 1)
    console.error(`zeericks1: could not start bun (${e.message}). Install Bun, or set BUN_EXE to its path.`)
    process.exit(1)
  })
  for (const s of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(s, () => child.kill(s))
  child.on("exit", (code, signal) => (signal ? process.kill(process.pid, signal) : process.exit(code ?? 0)))
}
start(0)
