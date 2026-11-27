import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { paths, pineconeKey, type Config } from "../config"
import { atomicWrite } from "../util"
import type { Embedding, SparseVec } from "./embed"
import { PineconeStore } from "./pinecone"
import type { Filter } from "./types"

export type Payload = Record<string, unknown>
export interface Point { id: string; payload: Payload; vec: Embedding }
export interface Hit { id: string; score: number; payload: Payload }
export type Collection = "chunks" | "rules"

export interface VectorStore {
  /** "pinecone" or "qdrant" (hosted), "local-file" (persisted, single machine) or "memory" (tests). */
  readonly kind: string
  /** True only for stores built from synthetic fixtures. */
  readonly synthetic: boolean
  ensure(dim: number): Promise<void>
  upsert(c: Collection, points: Point[]): Promise<void>
  /** Hybrid: dense plus lexical, reciprocal rank fusion. */
  search(c: Collection, q: Embedding, filter: Filter, limit: number): Promise<Hit[]>
  /** Exact payload match, no ranking. */
  lookup(c: Collection, filter: Filter, limit: number): Promise<Payload[]>
  count(c: Collection): Promise<number>
  /** Delete every record matching the filter, so a re-ingested book leaves no stale passages. */
  remove(c: Collection, filter: Filter): Promise<void>
  /** For stores that apply writes late: wait until they are visible. */
  settle?(c: Collection): Promise<number>
}

const matches = (payload: Payload, filter: Filter) =>
  Object.entries(filter).every(([k, want]) => {
    if (want === undefined) return true
    const have = payload[k]
    if (Array.isArray(have)) return Array.isArray(want) ? want.some((w) => have.includes(w)) : have.includes(want)
    if (Array.isArray(want)) return want.includes(have as string)
    return have === want
  })

const RRF_K = 60

export function rrf(lists: string[][]): Map<string, number> {
  const out = new Map<string, number>()
  for (const list of lists) list.forEach((id, rank) => out.set(id, (out.get(id) ?? 0) + 1 / (RRF_K + rank + 1)))
  return out
}

function dot(a: SparseVec, b: Map<number, number>, idf: (i: number) => number) {
  let s = 0
  a.indices.forEach((i, k) => {
    const w = b.get(i)
    if (w !== undefined) s += a.values[k]! * w * idf(i) ** 2
  })
  return s
}

interface Stored { id: string; payload: Payload; dense: number[]; sparse: SparseVec }

/** Mirrors Qdrant's hybrid-plus-RRF semantics. Optionally persisted to one JSON file (kind "local-file"). */
export class InMemoryStore implements VectorStore {
  private data: Record<Collection, Map<string, Stored>> = { chunks: new Map(), rules: new Map() }
  constructor(
    readonly kind: "memory" | "local-file" = "memory",
    readonly synthetic = false,
    private readonly persistPath?: string,
  ) {
    if (persistPath && existsSync(persistPath)) {
      const raw = JSON.parse(readFileSync(persistPath, "utf8")) as Record<Collection, Stored[]>
      for (const c of ["chunks", "rules"] as const) this.data[c] = new Map((raw[c] ?? []).map((s) => [s.id, s]))
    }
  }
  async ensure() {}
  private save() {
    if (!this.persistPath) return
    atomicWrite(this.persistPath, JSON.stringify({ chunks: [...this.data.chunks.values()], rules: [...this.data.rules.values()] }))
  }
  async upsert(c: Collection, points: Point[]) {
    for (const p of points) this.data[c].set(p.id, { id: p.id, payload: p.payload, dense: p.vec.dense, sparse: p.vec.sparse })
    this.save()
  }
  async search(c: Collection, q: Embedding, filter: Filter, limit: number) {
    const docs = [...this.data[c].values()]
    const pool = docs.filter((d) => matches(d.payload, filter))
    const df = new Map<number, number>()
    for (const d of docs) for (const i of d.sparse.indices) df.set(i, (df.get(i) ?? 0) + 1)
    const idf = (i: number) => Math.log(1 + (docs.length - (df.get(i) ?? 0) + 0.5) / ((df.get(i) ?? 0) + 0.5))
    const denseRank = pool
      .map((d) => ({ id: d.id, s: d.dense.reduce((s, x, i) => s + x * (q.dense[i] ?? 0), 0) }))
      .sort((a, b) => b.s - a.s)
      .slice(0, limit * 4)
    const lexRank = pool
      .map((d) => ({ id: d.id, s: dot(q.sparse, new Map(d.sparse.indices.map((i, k) => [i, d.sparse.values[k]!])), idf) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, limit * 4)
    const fused = rrf([denseRank.map((x) => x.id), lexRank.map((x) => x.id)])
    return [...fused.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([id, score]) => ({ id, score, payload: this.data[c].get(id)!.payload }))
  }
  async lookup(c: Collection, filter: Filter, limit: number) {
    return [...this.data[c].values()].filter((d) => matches(d.payload, filter)).slice(0, limit).map((d) => d.payload)
  }
  async count(c: Collection) {
    return this.data[c].size
  }
  async remove(c: Collection, filter: Filter) {
    for (const d of [...this.data[c].values()]) if (matches(d.payload, filter)) this.data[c].delete(d.id)
    this.save()
  }
}

type FetchLike = (url: string, init: RequestInit) => Promise<Response>

/** Hosted Qdrant over REST. Hybrid via the Query API: dense + sparse prefetch fused with RRF. */
export class QdrantStore implements VectorStore {
  readonly kind = "qdrant"
  readonly synthetic = false
  constructor(
    private readonly url: string,
    private readonly apiKey: string | undefined,
    private readonly prefix: string,
    private readonly doFetch: FetchLike = (u, i) => fetch(u, i),
  ) {}

  private name = (c: Collection) => `${this.prefix}_${c}`
  private async call(method: string, path: string, body?: unknown, okStatuses: number[] = []) {
    const res = await this.doFetch(`${this.url.replace(/\/$/, "")}${path}`, {
      method,
      headers: { "Content-Type": "application/json", ...(this.apiKey ? { "api-key": this.apiKey } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    if (!res.ok && !okStatuses.includes(res.status)) throw new Error(`qdrant ${method} ${path}: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`)
    return res
  }

  private static filter(f: Filter) {
    const must = Object.entries(f)
      .filter(([, v]) => v !== undefined)
      .map(([key, v]) => ({ key, match: Array.isArray(v) ? { any: v } : { value: v } }))
    return must.length ? { must } : undefined
  }

  async ensure(dim: number) {
    for (const c of ["chunks", "rules"] as const) {
      const name = this.name(c)
      const got = await this.call("GET", `/collections/${name}`, undefined, [404])
      if (got.status === 404) {
        await this.call("PUT", `/collections/${name}`, {
          vectors: { dense: { size: dim, distance: "Cosine" } },
          sparse_vectors: { lex: { modifier: "idf" } },
        })
      } else {
        const info = (await got.json()) as { result?: { config?: { params?: { vectors?: { dense?: { size?: number } } } } } }
        const size = info.result?.config?.params?.vectors?.dense?.size
        if (size !== undefined && size !== dim) throw new Error(`collection ${name} has dimension ${size}, pinned embedder is ${dim}`)
      }
      for (const field of ["id", "doc_id", "edition", "authority", "language", "kind", "clause_key", "part_numbers", "source_id", "confidence"])
        await this.call("PUT", `/collections/${name}/index`, { field_name: field, field_schema: "keyword" }, [400, 409])
      await this.call("PUT", `/collections/${name}/index`, { field_name: "needs_page_check", field_schema: "bool" }, [400, 409])
    }
  }

  async upsert(c: Collection, points: Point[]) {
    for (let i = 0; i < points.length; i += 64)
      await this.call("PUT", `/collections/${this.name(c)}/points?wait=true`, {
        points: points.slice(i, i + 64).map((p) => ({ id: p.id, payload: p.payload, vector: { dense: p.vec.dense, lex: p.vec.sparse } })),
      })
  }

  async search(c: Collection, q: Embedding, filter: Filter, limit: number) {
    const f = QdrantStore.filter(filter)
    const res = await this.call("POST", `/collections/${this.name(c)}/points/query`, {
      prefetch: [
        { query: q.dense, using: "dense", limit: limit * 4, ...(f ? { filter: f } : {}) },
        { query: q.sparse, using: "lex", limit: limit * 4, ...(f ? { filter: f } : {}) },
      ],
      query: { fusion: "rrf" },
      limit,
      with_payload: true,
      ...(f ? { filter: f } : {}),
    })
    const json = (await res.json()) as { result?: { points?: { id: string; score: number; payload: Payload }[] } }
    return (json.result?.points ?? []).map((p) => ({ id: String(p.id), score: p.score, payload: p.payload }))
  }

  async lookup(c: Collection, filter: Filter, limit: number) {
    const f = QdrantStore.filter(filter)
    const res = await this.call("POST", `/collections/${this.name(c)}/points/scroll`, { ...(f ? { filter: f } : {}), limit, with_payload: true })
    const json = (await res.json()) as { result?: { points?: { payload: Payload }[] } }
    return (json.result?.points ?? []).map((p) => p.payload)
  }

  async remove(c: Collection, filter: Filter) {
    const f = QdrantStore.filter(filter)
    if (!f) throw new Error("refusing to remove without a filter")
    await this.call("POST", `/collections/${this.name(c)}/points/delete?wait=true`, { filter: f })
  }

  async count(c: Collection) {
    const res = await this.call("POST", `/collections/${this.name(c)}/points/count`, { exact: true })
    return ((await res.json()) as { result?: { count?: number } }).result?.count ?? 0
  }
}

/** The hosted store the config asks for. "auto" takes whichever hosted store has credentials, else a local file. */
export function makeStore(config: Config, env: Record<string, string | undefined> = process.env, doFetch?: FetchLike): VectorStore {
  const want = config.store
  const key = want === "auto" || want === "pinecone" ? pineconeKey(config, env) : undefined
  if (want === "pinecone" && !key) throw new Error(`store pinecone needs ${config.pinecone.api_key_env} or pinecone.key_file`)
  if (key) return new PineconeStore(config, key, doFetch ? { fetch: doFetch } : {})
  const url = want === "local" ? undefined : env[config.qdrant.url_env]
  if (want === "qdrant" && !url) throw new Error(`store qdrant needs ${config.qdrant.url_env}`)
  if (url) return new QdrantStore(url, env[config.qdrant.api_key_env], config.qdrant.collection_prefix, doFetch)
  return new InMemoryStore("local-file", false, join(paths(config).index, `local-store-${config.domain}.json`))
}
