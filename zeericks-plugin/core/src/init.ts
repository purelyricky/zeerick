import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs"
import { dirname, join, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const TEMPLATE = fileURLToPath(new URL("../workspace-template/", import.meta.url))
const LAUNCHER = fileURLToPath(new URL("../../cli/bin/zeericks1.cjs", import.meta.url))
const CORE_CLI = fileURLToPath(new URL("./cli.ts", import.meta.url))

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(join(dir, d.name)) : [join(dir, d.name)]))

/**
 * Create a ZeeRicks1 workspace: OpenCode config that registers the research tools, a primary agent and a /make command,
 * plus zeericks1.json and an example corpus manifest. Existing files are left alone.
 */
export function initWorkspace(target: string) {
  const root = resolve(target)
  // The launcher is the only safe entry point: it restores the TUI preload that a bare `bun run` from the workspace loses.
  const fwd = (p: string) => p.split("\\").join("/")
  const launcher = existsSync(LAUNCHER) ? fwd(LAUNCHER) : undefined
  const run = launcher ? `node "${launcher}"` : `bun run "${fwd(CORE_CLI)}"`
  const argv = launcher ? `"node", "${launcher}"` : `"bun", "run", "${fwd(CORE_CLI)}"`
  const made: string[] = []
  const kept: string[] = []
  for (const src of files(TEMPLATE)) {
    const rel = relative(TEMPLATE, src)
    const dest = join(root, rel)
    if (existsSync(dest)) {
      kept.push(rel)
      continue
    }
    mkdirSync(dirname(dest), { recursive: true })
    writeFileSync(dest, readFileSync(src, "utf8").split("__RUN__").join(run).split("__ARGV__").join(argv).split("__WORKSPACE__").join(root.split("\\").join("/")))
    made.push(rel)
  }
  return { root, made, kept }
}
