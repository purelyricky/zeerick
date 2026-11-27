import { spawn } from "node:child_process"
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { basename, join } from "node:path"
import { createInterface } from "node:readline"
import { fileURLToPath } from "node:url"
import type { Config } from "../config"
import { loadType, typeDir } from "../types"

/**
 * One agent session of the tasker, on the OpenCode agent loop the fork already has. The harness writes the agent's
 * definition fresh each time, outside the box, so the tasker cannot change its own permissions.
 */

export const TASKER_AGENT = "zeericks1-tasker"
const LAUNCHER = fileURLToPath(new URL("../../../cli/bin/zeericks1.cjs", import.meta.url))
const AGENT_PROMPT = new URL("./tasker.md", import.meta.url)
/** The MCP server's name; its tools appear to the model as zr1desk_<tool>. */
const SERVER = "zr1desk"

export interface SessionRequest {
  config: Config
  taskRoot: string
  type: string
  model: string
  message: string
  maxSteps: number
  maxMs: number
  /** The session is stopped once it has used this many tokens. */
  maxTokens: number
  log?: (line: string) => void
}

export interface SessionResult {
  steps: number
  tokens: { input: number; output: number; reasoning: number; cacheRead: number }
  cost: number
  tools: Record<string, number>
  text: string
  exit: number
  timedOut: boolean
  /** Stopped at the token ceiling. */
  capped: boolean
  sessionID?: string
  error?: string
}

/** Runs one session. Tests inject their own. */
export interface Tasker {
  kind: string
  /** True for test doubles: output from one can never reach submit/. */
  synthetic: boolean
  run(req: SessionRequest): Promise<SessionResult>
}

/** Deny everything, then allow the desk and the web. Last rule wins. The platform and local addresses stay denied. */
export const PERMISSIONS: { action: string; resource: string; effect: "allow" | "deny" }[] = [
  { action: "*", resource: "*", effect: "deny" },
  { action: `${SERVER}*`, resource: "*", effect: "allow" },
  { action: "websearch", resource: "*", effect: "allow" },
  { action: "webfetch", resource: "*", effect: "allow" },
  { action: "webfetch", resource: "*hashlist.com*", effect: "deny" },
  { action: "webfetch", resource: "*localhost*", effect: "deny" },
  { action: "webfetch", resource: "*127.0.0.1*", effect: "deny" },
  { action: "webfetch", resource: "*[::1]*", effect: "deny" },
  { action: "webfetch", resource: "file:*", effect: "deny" },
]

/**
 * Outside every workspace, so the session inherits no AGENTS.md, tool server or permission of the operator's: the
 * tasker is told exactly what a tasker is told.
 */
export const desksDir = () => join(homedir(), ".local", "state", "zeericks1", "desks")

export function writeDesk(req: Pick<SessionRequest, "config" | "taskRoot" | "type" | "maxSteps">, prompt: string, base = desksDir()): string {
  const desk = join(base, basename(req.taskRoot))
  // Overwritten in place: a running server holds the folder open, so it cannot be removed on Windows.
  mkdirSync(join(desk, ".opencode", "agent"), { recursive: true })
  const fwd = (p: string) => p.split("\\").join("/")
  const config = {
    websearch: { provider: "exa" },
    mcp: {
      servers: {
        [SERVER]: {
          type: "local",
          codemode: false,
          command: ["node", fwd(LAUNCHER), "desk", "serve", fwd(req.taskRoot), "--type", req.type],
          environment: { ZEERICKS1_WORKSPACE: fwd(req.config.workspace) },
          timeout: { startup: 120_000, catalog: 120_000, execution: 1_800_000 },
        },
      },
    },
  }
  writeFileSync(join(desk, "opencode.jsonc"), JSON.stringify(config, null, 2) + "\n")
  const front = [
    "---",
    "description: ZeeRicks1 tasker. Authors one task at its desk.",
    "mode: primary",
    "hidden: true",
    `steps: ${req.maxSteps}`,
    "permissions:",
    ...PERMISSIONS.flatMap((p) => [`  - action: ${JSON.stringify(p.action)}`, `    resource: ${JSON.stringify(p.resource)}`, `    effect: ${p.effect}`]),
    "---",
    "",
  ].join("\n")
  writeFileSync(join(desk, ".opencode", "agent", `${TASKER_AGENT}.md`), front + prompt)
  return desk
}

export async function taskerPrompt(typeName: string) {
  const type = loadType(typeName)
  const hand = type.family === "cad" ? join(typeDir(type.id), "desk.md") : join(typeDir(type.id), "..", "_shared", "firmware-desk.md")
  const text = `${await Bun.file(AGENT_PROMPT).text()}\n${await Bun.file(hand).text()}`
  return text.replaceAll("__SERVER__", SERVER).replaceAll("__EXAMPLE__", type.answer_example ?? "")
}

export const totalTokens = (t: SessionResult["tokens"]) => t.input + t.output + t.reasoning + t.cacheRead

interface Event {
  type?: string
  sessionID?: string
  part?: { text?: string; tool?: string; tokens?: { input?: number; output?: number; reasoning?: number; cache?: { read?: number } }; cost?: number; state?: { status?: string; error?: string } }
  error?: { message?: string }
}

/** Adds one JSON event from `run --format json` to the running totals. */
export function tally(r: SessionResult, line: string): string | undefined {
  let e: Event
  try {
    e = JSON.parse(line) as Event
  } catch {
    return
  }
  if (e.sessionID) r.sessionID = e.sessionID
  if (e.type === "step_finish") {
    r.steps++
    const t = e.part?.tokens
    r.tokens.input += t?.input ?? 0
    r.tokens.output += t?.output ?? 0
    r.tokens.reasoning += t?.reasoning ?? 0
    r.tokens.cacheRead += t?.cache?.read ?? 0
    r.cost += e.part?.cost ?? 0
    return
  }
  if (e.type === "tool_use" && e.part?.tool) {
    r.tools[e.part.tool] = (r.tools[e.part.tool] ?? 0) + 1
    return `${e.part.tool}${e.part.state?.status === "error" ? ` (failed: ${String(e.part.state.error).slice(0, 160)})` : ""}`
  }
  if (e.type === "text") r.text += e.part?.text ?? ""
  if (e.type === "error") r.error = e.error?.message ?? "unknown error"
  return
}

export const emptyResult = (): SessionResult => ({ steps: 0, tokens: { input: 0, output: 0, reasoning: 0, cacheRead: 0 }, cost: 0, tools: {}, text: "", exit: 0, timedOut: false, capped: false })

const launch = (args: string[], cwd: string) =>
  new Promise<string>((done) => {
    const child = spawn("node", [LAUNCHER, ...args], { cwd, env: { ...process.env, PWD: cwd }, windowsHide: true, timeout: 60_000 })
    let out = ""
    child.stdout.on("data", (d) => (out += d))
    child.stderr.on("data", (d) => (out += d))
    child.on("error", (e) => done(e.message))
    child.on("close", () => done(out))
  })

/**
 * The agent loop takes its first step without waiting for tool servers, so the desk must be connected before the
 * session starts. Asking the background service for the folder's servers boots it and shows when the desk is up.
 */
export async function waitForDesk(desk: string, list: (cwd: string) => Promise<string> = (cwd) => launch(["mcp", "list"], cwd), tries = 30): Promise<string | undefined> {
  let said = ""
  for (let i = 0; i < tries; i++) {
    said = await list(desk)
    if (new RegExp(`${SERVER}\\s+connected`).test(said)) return undefined
    await new Promise((r) => setTimeout(r, i ? 1000 : 0))
  }
  return `the desk's tool server did not connect: ${said.trim().slice(-300)}`
}

/**
 * Killing the client leaves the session running, and spending, on the background service. It has to be told.
 */
export const interrupt = (sessionID: string, desk: string, call: (args: string[], cwd: string) => Promise<string> = launch) =>
  call(["api", "session.interrupt", "--param", `sessionID=${sessionID}`], desk)

export const appTasker: Tasker = {
  kind: "app",
  synthetic: false,
  async run(req) {
    const desk = writeDesk(req, await taskerPrompt(req.type))
    const result = emptyResult()
    // No model call is spent on a tasker without its box.
    const notUp = await waitForDesk(desk)
    if (notUp) return { ...result, exit: 1, error: notUp }
    const args = [LAUNCHER, "run", "--agent", TASKER_AGENT, "--model", req.model, "--format", "json", "--archived", "--title", "zeericks1 tasker"]
    const events = join(req.taskRoot, "session.jsonl")
    await new Promise<void>((done) => {
      const child = spawn("node", args, { cwd: desk, env: { ...process.env, PWD: desk }, windowsHide: true })
      let stopping: Promise<unknown> | undefined
      const halt = () => {
        stopping ??= (result.sessionID ? interrupt(result.sessionID, desk) : Promise.resolve()).then(() => {
          if (process.platform === "win32" && child.pid) spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], { windowsHide: true })
          else child.kill("SIGKILL")
        })
      }
      const timer = setTimeout(() => {
        result.timedOut = true
        halt()
      }, req.maxMs)
      let stderr = ""
      createInterface({ input: child.stdout }).on("line", (line) => {
        appendFileSync(events, line + "\n")
        const note = tally(result, line)
        if (note) req.log?.(`  step ${result.steps + 1}: ${note}`)
        if (!result.capped && totalTokens(result.tokens) >= req.maxTokens) {
          result.capped = true
          halt()
        }
      })
      child.stderr.on("data", (d) => (stderr = (stderr + String(d)).slice(-2000)))
      child.on("error", (e) => {
        result.error = e.message
        clearTimeout(timer)
        done()
      })
      child.on("close", (code) => {
        clearTimeout(timer)
        result.exit = code ?? 1
        if (result.exit !== 0 && !result.error) result.error = stderr.trim().slice(-600) || `exit ${code}`
        done()
      })
      child.stdin.end(req.message)
    })
    return result
  },
}
