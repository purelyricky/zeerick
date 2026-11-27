import { spawn } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import type { Config } from "./config"
import { Blocked, CaseRejected } from "./util"

/**
 * The generation model writes prose and CAD code. It never decides a stage transition, a score or an artifact path.
 * By default it goes through the app, so `make` uses the provider the operator is signed into.
 */
export interface Generator {
  readonly kind: string
  /** True for test doubles. Output from a synthetic generator can never reach submit/. */
  readonly synthetic: boolean
  /** Tokens spent so far, where the provider reports them. */
  tokens?(): number
  /** `files` are pictures to look at; only the app generator attaches them. */
  complete(req: { system: string; user: string; maxTokens?: number; files?: string[] }): Promise<string>
}

export class GeneratorUnavailable extends Error {}

type FetchLike = (url: string, init: RequestInit) => Promise<Response>

async function post(doFetch: FetchLike, url: string, headers: Record<string, string>, body: unknown): Promise<unknown> {
  let last = ""
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await doFetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) })
    if (res.ok) return res.json()
    last = `HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`
    if (res.status !== 429 && res.status < 500) break
    await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt))
  }
  throw new Error(`generator request failed: ${last}`)
}

export const GENERATOR_AGENT = "zeericks1-generator"
const LAUNCHER = fileURLToPath(new URL("../../cli/bin/zeericks1.cjs", import.meta.url))
const APP_TIMEOUT_MS = 20 * 60 * 1000

/** Runs the app once with the prompt on stdin (it can exceed the Windows command-line limit) and returns its output. */
export type RunApp = (args: string[], input: string, cwd: string) => Promise<{ code: number; stdout: string; stderr: string }>

const runApp: RunApp = (args, input, cwd) =>
  new Promise((resolve, reject) => {
    const child = spawn("node", [LAUNCHER, ...args], { cwd, env: { ...process.env, PWD: cwd }, timeout: APP_TIMEOUT_MS })
    let stdout = ""
    let stderr = ""
    child.stdout.setEncoding("utf8").on("data", (d) => (stdout += d))
    child.stderr.setEncoding("utf8").on("data", (d) => (stderr += d))
    child.on("error", reject)
    child.on("close", (code) => resolve({ code: code ?? 1, stdout, stderr }))
    child.stdin.end(input)
  })

/** The model the operator last picked in the TUI, as provider/model#variant. */
export function lastUsedModel(env: Record<string, string | undefined> = process.env): string | undefined {
  const file = join(env.XDG_STATE_HOME ?? join(homedir(), ".local", "state"), "zeericks1", "model.json")
  try {
    const state = JSON.parse(readFileSync(file, "utf8")) as { recent?: { providerID: string; modelID: string }[]; variant?: Record<string, string> }
    const first = state.recent?.[0]
    if (!first) return undefined
    const id = `${first.providerID}/${first.modelID}`
    const variant = state.variant?.[id]
    return variant && variant !== "default" ? `${id}#${variant}` : id
  } catch {
    return undefined
  }
}

/**
 * The model for the app generator: the configured one, else the TUI's last used one. Prompts carry excerpts of the
 * operator's books, so the app's hosted OpenCode models are never picked implicitly.
 */
export function appModel(config: Config, env: Record<string, string | undefined> = process.env): { model: string; from: "config" | "tui" } {
  if (config.generator.model) return { model: config.generator.model, from: "config" }
  const used = lastUsedModel(env)
  if (!used) throw new GeneratorUnavailable("no model chosen; sign in with /connect and pick one with /models in ZeeRicks1, or set generator.model in zeericks1.json")
  if (/^opencode(-go)?\//.test(used))
    throw new GeneratorUnavailable(`your last used model is the hosted ${used}; pick your own provider with /models, or set generator.model in zeericks1.json to use it on purpose`)
  return { model: used, from: "tui" }
}

function appGenerator(config: Config, env: Record<string, string | undefined>, run: RunApp): Generator {
  const { model } = appModel(config, env)
  if (!existsSync(join(config.workspace, ".opencode", "agent", `${GENERATOR_AGENT}.md`)))
    throw new GeneratorUnavailable(`the ${GENERATOR_AGENT} agent is missing; run: zeericks1 init in the workspace`)
  let spent = 0
  return {
    kind: `app:${model}`,
    synthetic: false,
    tokens: () => spent,
    async complete({ system, user, files }) {
      const args = ["run", "--agent", GENERATOR_AGENT, "--model", model, "--format", "json", "--archived", "--title", "zeericks1 make"]
      for (const f of files ?? []) args.push("--file", f)
      const r = await run(args, `<instructions>\n${system}\n</instructions>\n\n${user}`, config.workspace)
      const events = r.stdout.split("\n").flatMap((line) => {
        try {
          return [JSON.parse(line) as { type?: string; part?: { text?: string; tokens?: { input?: number; output?: number; reasoning?: number; cache?: { read?: number } } }; error?: { message?: string } }]
        } catch {
          return []
        }
      })
      for (const e of events) {
        const t = e?.type === "step_finish" ? e.part?.tokens : undefined
        if (t) spent += (t.input ?? 0) + (t.output ?? 0) + (t.reasoning ?? 0) + (t.cache?.read ?? 0)
      }
      const failure = events.find((e) => e?.type === "error")?.error?.message
      const reply = events.flatMap((e) => (e?.type === "text" ? [e.part?.text ?? ""] : [])).join("")
      if (failure || r.code !== 0 || !reply.trim())
        throw new Error(`generator ${model} failed: ${failure ?? (r.stderr.trim().slice(-400) || (r.code ? `exit ${r.code}` : "empty reply"))}. Check the sign-in with /connect and the model with /models.`)
      return reply
    },
  }
}

export function makeGenerator(config: Config, env: Record<string, string | undefined> = process.env, doFetch: FetchLike = (u, i) => fetch(u, i), run: RunApp = runApp): Generator {
  const g = config.generator
  if (g.kind === "app") return appGenerator(config, env, run)
  const keyName = g.api_key_env ?? (g.kind === "anthropic" ? "ANTHROPIC_API_KEY" : "OPENAI_API_KEY")
  const key = env[keyName]
  if (!key) throw new GeneratorUnavailable(`${keyName} not set`)
  const model = g.model ?? (g.kind === "anthropic" ? "claude-opus-5-5" : undefined)
  if (!model) throw new GeneratorUnavailable(`generator.model is required for ${g.kind}`)
  if (g.kind === "anthropic")
    return {
      kind: `anthropic:${model}`,
      synthetic: false,
      async complete({ system, user, maxTokens }) {
        const json = (await post(doFetch, `${g.base_url ?? "https://api.anthropic.com"}/v1/messages`, { "x-api-key": key, "anthropic-version": "2023-06-01" }, {
          model,
          max_tokens: maxTokens ?? 8192,
          system,
          messages: [{ role: "user", content: user }],
        })) as { content?: { type: string; text?: string }[] }
        return (json.content ?? []).map((c) => (c.type === "text" ? c.text ?? "" : "")).join("")
      },
    }
  if (!g.base_url) throw new GeneratorUnavailable("generator.base_url is required for openai-compatible")
  return {
    kind: `openai-compatible:${model}`,
    synthetic: false,
    async complete({ system, user, maxTokens }) {
      const json = (await post(doFetch, `${g.base_url}/chat/completions`, { Authorization: `Bearer ${key}` }, {
        model,
        max_tokens: maxTokens ?? 8192,
        messages: [{ role: "system", content: system }, { role: "user", content: user }],
      })) as { choices?: { message?: { content?: string } }[] }
      return json.choices?.[0]?.message?.content ?? ""
    },
  }
}

/** Pull the first JSON object or array out of a model reply (handles ``` fences and prose around it). */
export function extractJson<T = unknown>(text: string): T {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(text)
  const body = fenced ? fenced[1]! : text
  const start = body.search(/[\[{]/)
  if (start < 0) throw new Error("no JSON in model reply")
  const open = body[start]!
  const close = open === "{" ? "}" : "]"
  let depth = 0
  let inStr = false
  for (let i = start; i < body.length; i++) {
    const ch = body[i]!
    if (inStr) {
      if (ch === "\\") i++
      else if (ch === '"') inStr = false
    } else if (ch === '"') inStr = true
    else if (ch === open) depth++
    else if (ch === close && --depth === 0) return JSON.parse(body.slice(start, i + 1)) as T
  }
  throw new Error("unterminated JSON in model reply")
}

/** Ask for JSON; show the model why an unusable reply was rejected. Three tries, then only this case is lost. */
export async function completeJson<T>(g: Generator, system: string, user: string, validate: (v: unknown) => T, files?: string[]): Promise<T> {
  let ask = user
  let why = ""
  for (let attempt = 0; attempt < 3; attempt++) {
    const reply = await g.complete({ system, user: ask, files })
    try {
      return validate(extractJson(reply))
    } catch (e) {
      why = (e as Error).message
      ask = `${user}\n\nYour previous reply was rejected: ${why}\nReturn only valid JSON.`
    }
  }
  throw new CaseRejected(`the model gave no usable reply after 3 tries: ${why}`)
}

/**
 * Counts model calls (money) and rides out passing faults. A model that stays unreachable stops the run as blocked,
 * so the task can be resumed instead of dropping one candidate after another against a dead connection.
 */
export function metered(g: Generator, opts: { sleep?: (ms: number) => Promise<void> } = {}): Generator & { calls: () => number } {
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  let calls = 0
  return {
    kind: g.kind,
    synthetic: g.synthetic,
    calls: () => calls,
    ...(g.tokens ? { tokens: () => g.tokens!() } : {}),
    async complete(req) {
      let last = ""
      for (let attempt = 0; attempt < 3; attempt++) {
        if (attempt) await sleep(15_000 * attempt)
        calls++
        try {
          return await g.complete(req)
        } catch (e) {
          last = (e as Error).message
        }
      }
      throw new Blocked(0, "generation model", last)
    },
  }
}

/** Scripted generator for tests. Always synthetic. */
export function scriptedGenerator(replies: string[] | ((system: string, user: string, n: number) => string)): Generator {
  let n = 0
  return {
    kind: "scripted",
    synthetic: true,
    async complete({ system, user }) {
      const i = n++
      return typeof replies === "function" ? replies(system, user, i) : (replies[i] ?? replies[replies.length - 1] ?? "")
    },
  }
}
