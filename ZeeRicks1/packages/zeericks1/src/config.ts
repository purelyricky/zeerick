import { existsSync, readFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { readJson } from "./util"

export type FreecadRunnerKind = "docker" | "local"

export interface Config {
  /** Where work/, submit/, status/, cache/ and the local index live. */
  workspace: string
  freecad_runner?: FreecadRunnerKind
  freecad_image: string
  freecadcmd_path: string
  freecad_expected_version: string
  /** The kind of work this workspace authors. Selects which books are searched. */
  domain: string
  jev: { model: string; base_url: string; api_key_env: string; timeout_ms: number; key_file?: string }
  /** Which vector store to use. "auto": Pinecone if it has a key, else Qdrant if it has a URL, else a local file. */
  store: "auto" | "pinecone" | "qdrant" | "local"
  pinecone: { api_key_env: string; key_file?: string; index: string; cloud: string; region: string }
  qdrant: { url_env: string; api_key_env: string; collection_prefix: string }
  embedder: { kind: "hash" | "openai-compatible" | "pinecone"; dim: number; model?: string; base_url?: string; api_key_env?: string }
  /** "app" generates through the provider signed into in ZeeRicks1; the others call an API with a key. */
  generator: { kind: "app" | "anthropic" | "openai-compatible"; model?: string; base_url?: string; api_key_env?: string }
  /**
   * Off: a package is handed over once it builds, runs and has the platform's format; the team tests it online.
   * On: an idea judge and four model reviews also gate it (costs more).
   */
  model_review: boolean
  /** Before a CAD build, with model_review off: one review of the idea. If every idea is refused, nothing is built. */
  idea_review: boolean
  /** After it builds and runs, one self-review and one session to fix what it found. Never blocks the hand-over. */
  improve: boolean
  /** Delete the files of earlier runs when a new one starts. Off: everything is kept. */
  cleanup: boolean
  /** The budget of one `make`. The operator pays per model call, so these are lean. */
  limits: {
    /** Agent steps to find one idea and write its card. */
    idea_steps: number
    /** Agent steps to mend a refused idea whose core holds, once per idea. */
    revise_steps: number
    /** No new idea is started once a task has spent this many tokens without an accepted one. */
    idea_tokens: number
    /** Ideas a task may spend: a rejected card or a dropped build uses one. */
    max_ideas: number
    /** Agent steps to build an accepted idea. */
    agent_steps: number
    /** Agent steps of each repair session. */
    repair_steps: number
    /** Agent steps of the one improving session; too few and it ends half done and is thrown away. */
    improve_steps: number
    /** Repairs of defects per idea. */
    max_repairs: number
    /** All model calls of a run: agent steps, the idea judge and the reviews. */
    max_model_calls: number
    max_minutes: number
    /** One ceiling per task on all tokens (input, cached, output, reasoning), kept across resumes. */
    max_tokens: number
    freecad_timeout_s: number
  }
}

export const DEFAULT_IMAGE = "ghcr.io/talentrator/dop-desktop@sha256:1ca6b6a0ec50bcb9bde404ada88895c3e75a7e8d56bdeed0ccd21be8a9d3674c"

export const defaults = (workspace: string): Config => ({
  workspace,
  freecad_image: DEFAULT_IMAGE,
  freecadcmd_path: "freecadcmd",
  freecad_expected_version: "1.1.4",
  domain: "cad",
  model_review: false,
  idea_review: true,
  improve: true,
  cleanup: false,
  store: "auto",
  pinecone: { api_key_env: "PINECONE_API_KEY", index: "zeericks1", cloud: "aws", region: "us-east-1" },
  jev: { model: "jev-latest", base_url: "https://api.typesafe.ai", api_key_env: "TYPESAFE_API_KEY", timeout_ms: 30000 },
  qdrant: { url_env: "QDRANT_URL", api_key_env: "QDRANT_API_KEY", collection_prefix: "zeericks1" },
  embedder: { kind: "hash", dim: 512 },
  generator: { kind: "app" },
  limits: { idea_steps: 16, revise_steps: 8, idea_tokens: 1_000_000, max_ideas: 3, agent_steps: 50, repair_steps: 15, improve_steps: 30, max_repairs: 2, max_model_calls: 130, max_minutes: 75, max_tokens: 3_500_000, freecad_timeout_s: 300 },
})

/** Config is `zeericks1.json` in the workspace, or the path in ZEERICKS1_CONFIG. Env wins for workspace and runner. */
export function loadConfig(cwd = process.cwd(), env: Record<string, string | undefined> = process.env): Config {
  const workspace = resolve(env.ZEERICKS1_WORKSPACE ?? cwd)
  const base = defaults(workspace)
  const user = readJson<Partial<Config>>(env.ZEERICKS1_CONFIG ?? join(workspace, "zeericks1.json")) ?? {}
  const merged: Config = {
    ...base,
    ...user,
    workspace,
    jev: { ...base.jev, ...user.jev },
    pinecone: { ...base.pinecone, ...user.pinecone },
    qdrant: { ...base.qdrant, ...user.qdrant },
    embedder: { ...base.embedder, ...user.embedder },
    generator: { ...base.generator, ...user.generator },
    limits: { ...base.limits, ...user.limits },
  }
  const runner = env.ZEERICKS1_FREECAD_RUNNER ?? merged.freecad_runner
  if (runner !== undefined && runner !== "docker" && runner !== "local")
    throw new Error(`freecad_runner must be "docker" or "local", got ${JSON.stringify(runner)}`)
  merged.freecad_runner = runner
  return merged
}

export const smokeRecord = (c: Config) => join(c.workspace, "status", "smoke.json")

/** Ideas of tasks whose folders are gone, so they are not made twice and numbers are not reused. */
export const historyFile = (c: Config) => join(c.workspace, "status", "history.jsonl")

export const paths = (c: Config) => ({
  status: join(c.workspace, "status", "deferred.json"),
  work: join(c.workspace, "work"),
  submit: join(c.workspace, "submit"),
  cache: join(c.workspace, "cache"),
  index: join(c.workspace, "index"),
  corpus: join(c.workspace, "corpus"),
  excluded: join(c.workspace, "excluded.json"),
})

/**
 * A key from the environment, or else from a notes file the operator keeps (`name = value` or `name: value`,
 * one per line). The value is read when needed and never copied, printed or written into a package.
 */
export function secret(
  config: Config,
  env: Record<string, string | undefined>,
  source: { api_key_env: string; key_file?: string },
  lineName: RegExp,
): string | undefined {
  if (env[source.api_key_env]) return env[source.api_key_env]
  if (!source.key_file) return undefined
  const file = resolve(config.workspace, source.key_file)
  if (!existsSync(file)) return undefined
  for (const line of readFileSync(file, "utf8").split(String.fromCharCode(10))) {
    const m = /^\s*(?:export\s+)?([A-Za-z][\w .-]*?)\s*[=:]\s*["']?([A-Za-z0-9_\-.]{12,})["']?\s*$/.exec(line)
    if (m && lineName.test(m[1]!)) return m[2]
  }
  return undefined
}

export const pineconeKey = (config: Config, env: Record<string, string | undefined> = process.env) =>
  secret(config, env, config.pinecone, /pine/i)

export const jevKey = (config: Config, env: Record<string, string | undefined> = process.env) =>
  secret(config, env, config.jev, /jev|typesafe/i)
