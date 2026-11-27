import { join } from "node:path"
import { jevKey, paths, type Config } from "../config"
import { atomicWrite, hashOf, readJson } from "../util"

/**
 * Jev (TypeSafe System One) adapter. Advisory only: deterministic code owns every decision that matters.
 * Interface verified against https://api.typesafe.ai/openapi.json (POST /v1/systemone, GET /v1/models),
 * read 2026-11-25. Live behaviour is NOT verified until `zeericks1 selftest jev` passes.
 */
export const ADAPTER_VERSION = "jev-adapter/1"

export type Skipped = { ok: false; skipped: true; reason: string }
export type Result<T> = ({ ok: true; model: string; cached: boolean; latencyMs: number } & T) | Skipped

export interface ChoiceOut { choice: string; confidence: number; probabilities: Record<string, number> }
export interface ScoreOut { score: number; confidence: number; probabilities: Record<string, number> }
export interface NoulOut { noul: number }
export interface RankOut { ranked: { id: string; p: number }[] }

export interface Jev {
  readonly kind: "typesafe" | "unavailable"
  choice(state: unknown, instructions: string, options: Record<string, string>): Promise<Result<ChoiceOut>>
  score(state: unknown, instructions: string, levels: string[]): Promise<Result<ScoreOut>>
  noul(state: unknown, statement: string): Promise<Result<NoulOut>>
  /** Probability each candidate satisfies the query, descending. One noul per candidate, batched. */
  rank(query: string, candidates: { id: string; text: string }[]): Promise<Result<RankOut>>
}

type FetchLike = (url: string, init: RequestInit) => Promise<Response>
type Question =
  | { type: "choice"; instructions: string; criteria: Record<string, string> }
  | { type: "score"; instructions: string; criteria: string[] }
  | { type: "noul"; instructions: string }

interface Answer { type: string; choice?: unknown; score?: unknown; noul?: unknown; confidence?: unknown; probabilities?: unknown }
interface Response1 { model?: unknown; answers?: Record<string, Answer> }

const unit = (n: unknown, what: string) => {
  if (typeof n !== "number" || !Number.isFinite(n) || n < 0 || n > 1) throw new Error(`${what} out of [0,1]: ${String(n)}`)
  return n
}

/** Validate one answer against the question that produced it. Throws on any schema or range violation. */
export function validateAnswer(id: string, q: Question, a: Answer | undefined) {
  if (!a) throw new Error(`answer "${id}" missing from response`)
  if (a.type !== q.type) throw new Error(`answer "${id}" has type ${String(a.type)}, expected ${q.type}`)
  if (q.type === "noul") return { noul: unit(a.noul, `${id}.noul`) } satisfies NoulOut
  const probs = a.probabilities as Record<string, number> | undefined
  if (!probs || typeof probs !== "object") throw new Error(`answer "${id}" has no probabilities`)
  const keys = q.type === "choice" ? Object.keys(q.criteria) : q.criteria.map((_, i) => String(i))
  for (const k of Object.keys(probs)) if (!keys.includes(k)) throw new Error(`answer "${id}" has unknown key ${k}`)
  Object.values(probs).forEach((p) => unit(p, `${id}.probability`))
  const confidence = unit(a.confidence, `${id}.confidence`)
  if (q.type === "choice") {
    if (typeof a.choice !== "string" || !keys.includes(a.choice)) throw new Error(`answer "${id}" chose unknown option ${String(a.choice)}`)
    return { choice: a.choice, confidence, probabilities: probs } satisfies ChoiceOut
  }
  const s = a.score
  if (typeof s !== "number" || !Number.isFinite(s) || s < 0 || s > q.criteria.length - 1) throw new Error(`answer "${id}" score out of range: ${String(s)}`)
  return { score: s, confidence, probabilities: probs } satisfies ScoreOut
}

export interface TypeSafeOptions {
  fetch?: FetchLike
  env?: Record<string, string | undefined>
  /** Disable the on-disk decision cache (selftest does). */
  noCache?: boolean
  sleep?: (ms: number) => Promise<void>
}

export class TypeSafeJev implements Jev {
  readonly kind = "typesafe" as const
  private readonly doFetch: FetchLike
  private readonly env: Record<string, string | undefined>
  constructor(
    private readonly config: Config,
    private readonly opts: TypeSafeOptions = {},
  ) {
    this.doFetch = opts.fetch ?? ((u, i) => fetch(u, i))
    this.env = opts.env ?? process.env
  }

  private key() {
    return jevKey(this.config, this.env)
  }

  /** One request, many questions. Retries 429 and 5xx twice with backoff. */
  async request(state: unknown, questions: Record<string, Question>): Promise<Result<{ answers: Record<string, unknown> }>> {
    const key = this.key()
    if (!key) return { ok: false, skipped: true, reason: `${this.config.jev.api_key_env} not set` }
    const body = { state, model: this.config.jev.model, questions }
    const cacheKey = hashOf({ body, adapter: ADAPTER_VERSION })
    const cacheFile = join(paths(this.config).cache, "jev", `${cacheKey}.json`)
    if (!this.opts.noCache) {
      const hit = readJson<{ model: string; answers: Record<string, unknown> }>(cacheFile)
      if (hit) return { ok: true, model: hit.model, cached: true, latencyMs: 0, answers: hit.answers }
    }
    const sleep = this.opts.sleep ?? ((ms) => new Promise<void>((r) => setTimeout(r, ms)))
    let lastReason = "no attempt"
    for (let attempt = 0; attempt < 3; attempt++) {
      const started = Date.now()
      const ctl = new AbortController()
      const timer = setTimeout(() => ctl.abort(), this.config.jev.timeout_ms)
      try {
        const res = await this.doFetch(`${this.config.jev.base_url}/v1/systemone`, {
          method: "POST",
          headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: ctl.signal,
        })
        if (res.status === 429 || res.status >= 500) {
          lastReason = `HTTP ${res.status}`
          await sleep(500 * 2 ** attempt)
          continue
        }
        if (!res.ok) return { ok: false, skipped: true, reason: `HTTP ${res.status}: ${(await res.text()).slice(0, 300)}` }
        const json = (await res.json()) as Response1
        if (typeof json.model !== "string" || !json.answers) return { ok: false, skipped: true, reason: "response lacks model or answers" }
        const answers = Object.fromEntries(Object.entries(questions).map(([id, q]) => [id, validateAnswer(id, q, json.answers![id])]))
        if (!this.opts.noCache) atomicWrite(cacheFile, JSON.stringify({ model: json.model, answers }))
        return { ok: true, model: json.model, cached: false, latencyMs: Date.now() - started, answers }
      } catch (e) {
        lastReason = ctl.signal.aborted ? `timeout after ${this.config.jev.timeout_ms}ms` : (e as Error).message
        if (!ctl.signal.aborted && /out of|missing|unknown|expected|no probabilities|lacks/.test(lastReason)) return { ok: false, skipped: true, reason: `schema: ${lastReason}` }
        await sleep(500 * 2 ** attempt)
      } finally {
        clearTimeout(timer)
      }
    }
    return { ok: false, skipped: true, reason: `unavailable after retries: ${lastReason}` }
  }

  private async one<T>(state: unknown, q: Question): Promise<Result<T>> {
    const r = await this.request(state, { q })
    if (!r.ok) return r
    const { answers, ...meta } = r
    return { ...meta, ...(answers.q as T) } as Result<T>
  }

  choice(state: unknown, instructions: string, options: Record<string, string>) {
    return this.one<ChoiceOut>(state, { type: "choice", instructions, criteria: options })
  }
  score(state: unknown, instructions: string, levels: string[]) {
    return this.one<ScoreOut>(state, { type: "score", instructions, criteria: levels })
  }
  noul(state: unknown, statement: string) {
    return this.one<NoulOut>(state, { type: "noul", instructions: statement })
  }

  async rank(query: string, candidates: { id: string; text: string }[]): Promise<Result<RankOut>> {
    const state = { query, candidates: Object.fromEntries(candidates.map((c) => [c.id, c.text])) }
    const out: { id: string; p: number }[] = []
    let model = ""
    let cached = true
    let latencyMs = 0
    for (let i = 0; i < candidates.length; i += 20) {
      const batch = candidates.slice(i, i + 20)
      const questions = Object.fromEntries(
        batch.map((c, j) => [`c${i + j}`, { type: "noul", instructions: `Candidate "${c.id}" satisfies the query.` } as Question]),
      )
      const r = await this.request(state, questions)
      if (!r.ok) return r
      model = r.model
      cached = cached && r.cached
      latencyMs += r.latencyMs
      batch.forEach((c, j) => out.push({ id: c.id, p: (r.answers[`c${i + j}`] as NoulOut).noul }))
    }
    return { ok: true, model, cached, latencyMs, ranked: out.sort((a, b) => b.p - a.p) }
  }

  /** GET /v1/models, used by selftest and doctor. */
  async models(): Promise<{ ok: true; names: string[] } | Skipped> {
    const key = this.key()
    if (!key) return { ok: false, skipped: true, reason: `${this.config.jev.api_key_env} not set` }
    try {
      const res = await this.doFetch(`${this.config.jev.base_url}/v1/models`, { headers: { Authorization: `Bearer ${key}` } })
      if (!res.ok) return { ok: false, skipped: true, reason: `HTTP ${res.status}` }
      const json = (await res.json()) as unknown
      const list = Array.isArray(json) ? json : ((json as { models?: unknown[]; data?: unknown[] }).models ?? (json as { data?: unknown[] }).data ?? [])
      const names = list.flatMap((m) => (typeof m === "string" ? [m] : typeof (m as { name?: unknown }).name === "string" ? [(m as { name: string }).name] : typeof (m as { id?: unknown }).id === "string" ? [(m as { id: string }).id] : []))
      return { ok: true, names }
    } catch (e) {
      return { ok: false, skipped: true, reason: (e as Error).message }
    }
  }
}

/** Used when no key is configured. Every call reports a skip, never a made-up answer. */
export class UnavailableJev implements Jev {
  readonly kind = "unavailable" as const
  constructor(private readonly reason: string) {}
  private skip = async (): Promise<Skipped> => ({ ok: false, skipped: true, reason: this.reason })
  choice = this.skip as Jev["choice"]
  score = this.skip as Jev["score"]
  noul = this.skip as Jev["noul"]
  rank = this.skip as Jev["rank"]
}

export function makeJev(config: Config, opts: TypeSafeOptions = {}): Jev {
  const env = opts.env ?? process.env
  return jevKey(config, env) ? new TypeSafeJev(config, opts) : new UnavailableJev(`${config.jev.api_key_env} not set`)
}
