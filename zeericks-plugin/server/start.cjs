// Starts the studio's MCP server with Bun. On Windows an npm install of Bun is a .cmd shim Node cannot spawn.
const { spawn } = require("child_process")
const fs = require("fs")
const path = require("path")

function findBun() {
  if (process.env.BUN_EXE) return process.env.BUN_EXE
  const names = process.platform === "win32" ? ["bun.exe", path.join("node_modules", "bun", "bin", "bun.exe")] : ["bun"]
  for (const dir of (process.env.PATH || "").split(path.delimiter))
    for (const name of names) if (dir && fs.existsSync(path.join(dir, name))) return path.join(dir, name)
  return "bun"
}

const child = spawn(findBun(), [path.join(__dirname, "server.ts")], { stdio: "inherit" })
child.on("error", (e) => {
  console.error(`zeericks: could not start Bun (${e.message}). Install Bun, or set BUN_EXE to its path.`)
  process.exit(1)
})
for (const s of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(s, () => child.kill(s))
child.on("exit", (code) => process.exit(code ?? 1))
