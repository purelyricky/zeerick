import { appendFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join, relative, resolve, sep } from "node:path"
import { createInterface } from "node:readline"
import type { Box } from "../box"
import { checkPackage, localLibrary } from "../delivery/checks"
import { rehearse } from "../delivery/rehearsal"
import { historyFile, smokeRecord, type Config } from "../config"
import type { Jev } from "../jev/adapter"
import { callTool, TOOL_DEFS, type ResearchTools } from "../research/tools"
import { returnForm, type TaskType } from "../types"
import { bound, nowIso, readJson } from "../util"

/**
 * The tasker's desk, as a stdio MCP server. It is the whole of what the agent can touch: the task's box (its folder
 * mounted at /app), the library, an idea ranker, the ledger and the rehearsal. No host files, no keys, no check code,
 * no other task's private folder.
 */
export interface Desk {
  config: Config
  type: TaskType
  /** work/<id> */
  taskRoot: string
  box: Box
  tools?: ResearchTools
  jev: Jev
}

export const boxDir = (taskRoot: string) => join(taskRoot, "box")

/** A path inside the box folder. Anything outside it, or reached through a link, is refused. */
export function inBox(taskRoot: string, path: string): string {
  const root = resolve(boxDir(taskRoot))
  const rel = path.replace(/\\/g, "/").replace(/^\/app(\/|$)/, "")
  if (rel.startsWith("/") || /^[A-Za-z]:/.test(rel)) throw new Error(`${path} is outside /app`)
  const full = resolve(root, rel)
  const inside = relative(root, full)
  if (inside === ".." || inside.startsWith(`..${sep}`) || resolve(root, inside) !== full) throw new Error(`${path} is outside /app`)
  let at = root
  for (const part of inside.split(sep).filter(Boolean)) {
    at = join(at, part)
    if (existsSync(at) && lstatSync(at).isSymbolicLink()) throw new Error(`${path} goes through a link`)
  }
  return full
}

const str = (v: unknown, k: string) => {
  if (typeof v !== "string") throw new Error(`${k} must be a string`)
  return v
}

const obj = (properties: Record<string, unknown>, required: string[] = []) => ({ type: "object", properties, required })

export const DESK_TOOLS = [
  { name: "box_run", description: "Run a bash command inside your box (the task's pinned image, network off, its CPU and memory). Working folder /app, which persists between calls; everything else is a fresh container each time. python3 and the box's tools are there (see /app/brief/box.md). Read the output: some tools exit 0 after a script error.", inputSchema: obj({ command: { type: "string" }, timeout_s: { type: "number" } }, ["command"]) },
  { name: "box_write", description: "Write a text file under /app (creates folders).", inputSchema: obj({ path: { type: "string" }, content: { type: "string" }, append: { type: "boolean" } }, ["path", "content"]) },
  { name: "box_read", description: "Read a text file under /app. offset and limit are line numbers.", inputSchema: obj({ path: { type: "string" }, offset: { type: "number" }, limit: { type: "number" } }, ["path"]) },
  { name: "box_list", description: "List files under /app or one of its folders.", inputSchema: obj({ path: { type: "string" } }) },
  { name: "rehearse", description: "Run the studio's delivery check on /app/package exactly as uploaded: the static checks, then gold, each wrong, the alternate design and missing, unopenable and faked answers in fresh containers. Free of model cost. You cannot edit it. A package is not done until it returns passed.", inputSchema: obj({}) },
  { name: "rank_ideas", description: "Ask the Jev classifier to rank candidate ideas by how silent, observable and derivable they are. Advisory.", inputSchema: obj({ ideas: { type: "array", items: obj({ id: { type: "string" }, text: { type: "string" } }, ["id", "text"]) } }, ["ideas"]) },
  { name: "idea_ledger", description: "Titles and one-line ideas of tasks already made, so you do not repeat one.", inputSchema: obj({}) },
] as const

export interface LedgerEntry {
  id: string
  title: string
  idea: string
}

/** Titles and ideas only: nothing else from another task is ever shown to the tasker. */
export function history(config: Config): LedgerEntry[] {
  const file = historyFile(config)
  if (!existsSync(file)) return []
  return readFileSync(file, "utf8").split("\n").filter(Boolean).flatMap((l) => {
    try {
      return [JSON.parse(l) as LedgerEntry]
    } catch {
      return []
    }
  })
}

export function ledger(config: Config, except?: string): LedgerEntry[] {
  const work = join(config.workspace, "work")
  const old = history(config)
  if (!existsSync(work)) return old
  const rejected = readdirSync(work).flatMap((id) => {
    const file = join(work, id, "state.json")
    const state = existsSync(file) ? safeJson<{ rejected?: { idea: string }[] }>(file) : undefined
    return (state?.rejected ?? []).map((r) => ({ id, title: "rejected", idea: r.idea.slice(0, 300) }))
  })
  const built = readdirSync(work).flatMap((id) => {
    if (id === except) return []
    const pkg = join(work, id, "box", "package")
    const d = existsSync(join(pkg, "task.json")) ? safeJson<{ idea?: string }>(join(pkg, "task.json")) : undefined
    if (!d?.idea) return []
    const title = existsSync(join(pkg, "title.txt")) ? readFileSync(join(pkg, "title.txt"), "utf8").trim() : id
    return [{ id, title: title.slice(0, 200), idea: String(d.idea).slice(0, 300) }]
  })
  const now = [...built, ...rejected]
  return [...now, ...old.filter((o) => o.id !== except && !now.some((n) => n.idea === o.idea))]
}

function safeJson<T>(file: string): T | undefined {
  try {
    return readJson<T>(file)
  } catch {
    return undefined
  }
}

export interface ToolReply {
  text: string
  images?: { mimeType: string; data: string }[]
}

export async function deskCall(desk: Desk, name: string, args: Record<string, unknown>): Promise<ToolReply> {
  const { taskRoot, type, box, config } = desk
  const json = (v: unknown): ToolReply => ({ text: JSON.stringify(v, null, 1) })

  if (name === "box_run") {
    const command = str(args.command, "command")
    const timeoutS = Math.min(Math.max(Number(args.timeout_s) || 300, 5), type.grade_timeout_s)
    mkdirSync(boxDir(taskRoot), { recursive: true })
    const r = await box.run({ argv: ["bash", "-c", command], mounts: [{ host: boxDir(taskRoot), box: "/app" }], workdir: "/app", timeoutS })
    const out = bound(r.stdout, 8000).text
    const err = bound(r.stderr, 4000).text
    return { text: `exit ${r.exitCode}${r.timedOut ? " (timed out)" : ""}, ${(r.durationMs / 1000).toFixed(1)} s\n${out}${err.trim() ? `\n--- stderr\n${err}` : ""}` }
  }
  if (name === "box_write") {
    const file = inBox(taskRoot, str(args.path, "path"))
    const content = str(args.content, "content")
    mkdirSync(dirname(file), { recursive: true })
    if (args.append === true) appendFileSync(file, content)
    else writeFileSync(file, content)
    return { text: `wrote ${content.length} characters` }
  }
  if (name === "box_read") {
    const file = inBox(taskRoot, str(args.path, "path"))
    if (!existsSync(file) || !lstatSync(file).isFile()) return { text: "no such file" }
    if (/\.(png|jpe?g)$/i.test(file)) return { text: "image", images: [{ mimeType: /\.png$/i.test(file) ? "image/png" : "image/jpeg", data: readFileSync(file).toString("base64") }] }
    const lines = readFileSync(file, "utf8").split("\n")
    const from = Math.max(0, (Number(args.offset) || 1) - 1)
    const to = args.limit ? from + Number(args.limit) : lines.length
    return { text: bound(lines.slice(from, to).join("\n"), 24_000).text }
  }
  if (name === "box_list") {
    const dir = inBox(taskRoot, typeof args.path === "string" ? args.path : ".")
    if (!existsSync(dir)) return { text: "no such folder" }
    const walk = (d: string, depth: number): string[] =>
      readdirSync(d, { withFileTypes: true }).flatMap((e) => {
        const rel = relative(dir, join(d, e.name)).split(sep).join("/")
        if (e.isDirectory()) return depth < 4 && e.name !== "__pycache__" ? [`${rel}/`, ...walk(join(d, e.name), depth + 1)] : [`${rel}/`]
        return [`${rel} (${lstatSync(join(d, e.name)).size})`]
      })
    return { text: walk(dir, 0).slice(0, 400).join("\n") || "(empty)" }
  }
  if (name === "rehearse") {
    const root = join(boxDir(taskRoot), "package")
    const checks = checkPackage({ root, type, form: returnForm(type.id), library: localLibrary(config, type.domains), ledger: ledger(config, taskRoot.split(/[\\/]/).pop()) })
    const r = await rehearse({ type, box, packageDir: root, workDir: join(taskRoot, "rehearsal"), smokeRecord: smokeRecord(config) })
    return json({ passed: r.passed && checks.blocking.length === 0, blocking: [...checks.blocking, ...r.failures].map((s) => bound(s, 1500).text), warnings: [...checks.warnings, ...r.warnings.map((w) => `compiler ${w}`)], rewards: Object.fromEntries(Object.entries(r.rewards).map(([k, v]) => [k, v && { reward: v.reward, category: v.failure_category, failed: v.info.failed }])) })
  }
  if (name === "rank_ideas") {
    const ideas = Array.isArray(args.ideas) ? (args.ideas as { id: string; text: string }[]).slice(0, 12) : []
    if (!ideas.length) throw new Error("ideas must be a list of {id, text}")
    const r = await desk.jev.rank(desk.type.family === "cad" ? "A design rule that a competent first-pass CAD design could silently skip, that is visible as a measurable size, clearance, fit or path in a saved part, and that can be derived offline from a named standard." : "A firmware problem where the obvious fix works in the easy case and fails a stated case, observable on serial output alone.", ideas.map((i) => ({ id: String(i.id), text: String(i.text).slice(0, 600) })))
    return json(r.ok ? { ranked: r.ranked } : { skipped: r.reason })
  }
  if (name === "idea_ledger") return json(ledger(config, taskRoot.split(/[\\/]/).pop()))

  if (TOOL_DEFS.some((t) => t.name === name)) {
    if (!desk.tools) throw new Error("the library is not available")
    const input = name === "research_search" || name === "rule_search" ? { ...args, limit: Math.min(Number(args.limit) || 4, 6) } : args
    const out = (await callTool(desk.tools, name, input)) as { images?: ToolReply["images"]; hits?: { text: string }[] }
    const { images, ...rest } = out
    if (rest.hits) rest.hits = rest.hits.map((h) => ({ ...h, text: bound(h.text, 600).text }))
    return { text: bound(JSON.stringify(rest, null, 1), 24_000).text, ...(images ? { images } : {}) }
  }
  throw new Error(`unknown tool ${name}`)
}

export async function serveDesk(desk: Desk, input = process.stdin, output = process.stdout) {
  const send = (msg: unknown) => output.write(JSON.stringify(msg) + "\n")
  const log = (e: Record<string, unknown>) => appendFileSync(join(desk.taskRoot, "desk.jsonl"), JSON.stringify({ at: nowIso(), ...e }) + "\n")
  const rl = createInterface({ input })
  for await (const line of rl) {
    if (!line.trim()) continue
    let req: { id?: number | string; method: string; params?: { name?: string; arguments?: Record<string, unknown> } }
    try {
      req = JSON.parse(line)
    } catch {
      send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "parse error" } })
      continue
    }
    if (req.id === undefined) continue
    if (req.method === "initialize") send({ jsonrpc: "2.0", id: req.id, result: { protocolVersion: "2024-11-05", capabilities: { tools: {} }, serverInfo: { name: "zeericks1-desk", version: "0.2.0" } } })
    else if (req.method === "ping") send({ jsonrpc: "2.0", id: req.id, result: {} })
    else if (req.method === "tools/list") send({ jsonrpc: "2.0", id: req.id, result: { tools: [...DESK_TOOLS, ...TOOL_DEFS] } })
    else if (req.method === "tools/call") {
      const name = req.params?.name ?? ""
      const started = Date.now()
      try {
        const out = await deskCall(desk, name, req.params?.arguments ?? {})
        log({ tool: name, ok: true, ms: Date.now() - started })
        send({ jsonrpc: "2.0", id: req.id, result: { content: [{ type: "text", text: out.text }, ...(out.images ?? []).map((i) => ({ type: "image", ...i }))] } })
      } catch (e) {
        log({ tool: name, ok: false, ms: Date.now() - started, error: (e as Error).message.slice(0, 500) })
        send({ jsonrpc: "2.0", id: req.id, result: { isError: true, content: [{ type: "text", text: (e as Error).message }] } })
      }
    } else send({ jsonrpc: "2.0", id: req.id, error: { code: -32601, message: `method not found: ${req.method}` } })
  }
}
