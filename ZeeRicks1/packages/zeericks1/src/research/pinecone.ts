import type { Config } from "../config"
import type { Embedder, Embedding } from "./embed"
import { rrf, type Collection, type Hit, type Payload, type Point, type VectorStore } from "./store"
import type { Filter } from "./types"

const API = "https://api.pinecone.io"
const API_VERSION = "2026-07"
export const PINECONE_MODEL = "llama-text-embed-v2"
/** Documents per upsert when the schema embeds text (Pinecone's limit). */
const BATCH = 96
/** Metadata fields that can be filtered on. The whole record travels beside them as a JSON string. */
const FILTER_KEYS = ["id", "doc_id", "edition", "authority", "language", "kind", "clause_key", "part_numbers", "source_id", "confidence", "needs_page_check"]

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>
export type Sleep = (ms: number) => Promise<void>
const realSleep: Sleep = (ms) => new Promise((r) => setTimeout(r, ms))

type Opts = { fetch?: FetchLike; sleep?: Sleep }

const matchClause = (filter: Filter) => {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(filter)) if (v !== undefined) out[k] = Array.isArray(v) ? { $in: v } : { $eq: v }
  return Object.keys(out).length ? out : undefined
}

/** What Pinecone stores for one record: the text it embeds and indexes, the filter fields and the record itself. */
function document(point: Point) {
  const doc: Record<string, unknown> = { _id: point.id, chunk_text: point.vec.text, payload: JSON.stringify(point.payload) }
  // German books also go in the German keyword field, so compounds and umlauts are matched as German.
  if (point.payload.language === "de") doc.text_de = point.vec.text
  for (const k of FILTER_KEYS) {
    const v = point.payload[k]
    if (v !== undefined && v !== null && !(Array.isArray(v) && v.length === 0)) doc[k] = v
  }
  return doc
}

type Stored = Record<string, unknown> & { _id: string; payload?: string }
const decode = (d: Stored): Payload => JSON.parse(d.payload ?? "{}") as Payload

/**
 * A Pinecone document index: Pinecone embeds the text (llama-text-embed-v2) and keeps a keyword index of it, so no
 * vectors are made here. A search runs both and fuses the two rankings. Each domain of work has its own namespaces.
 */
export class PineconeStore implements VectorStore {
  readonly kind = "pinecone"
  readonly synthetic = false
  private base?: string
  private written = new Map<Collection, Set<string>>()

  constructor(
    private readonly config: Config,
    private readonly key: string,
    private readonly opts: Opts = {},
  ) {}

  private namespace = (c: Collection) => `${this.config.domain}-${c}`

  /** One authenticated call, waiting out rate limits and brief faults. The key never appears in an error. */
  private async call(method: string, url: string, body?: unknown, ok: number[] = []) {
    const doFetch = this.opts.fetch ?? ((u, i) => fetch(u, i))
    const sleep = this.opts.sleep ?? realSleep
    for (let attempt = 1; ; attempt++) {
      const res = await doFetch(url, {
        method,
        headers: { "Api-Key": this.key, "X-Pinecone-Api-Version": API_VERSION, "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      }).catch((e: Error) => new Response(e.message, { status: 599 }))
      if (res.ok || ok.includes(res.status)) return res
      // Embedding limits are per minute, so a 429 is worth waiting out for several minutes.
      const retry = res.status === 429 ? attempt < 12 : res.status >= 500 && attempt < 5
      if (!retry) throw new Error(`pinecone ${method} ${new URL(url).pathname}: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`)
      const after = Number(res.headers.get("retry-after"))
      await sleep(after > 0 ? after * 1000 : Math.min(60_000, (res.status === 429 ? 10_000 : 1000) * attempt))
    }
  }

  private async describe() {
    const res = await this.call("GET", `${API}/indexes/${this.config.pinecone.index}`, undefined, [404])
    if (res.status === 404) return undefined
    return (await res.json()) as {
      host: string
      status: { ready: boolean }
      schema?: { fields?: Record<string, { embed?: { dimension?: number } }> }
    }
  }

  private async host() {
    if (this.base) return this.base
    const info = await this.describe()
    if (info) this.base = info.host.startsWith("http") ? info.host : `https://${info.host}`
    return this.base
  }

  private async url(c: Collection, action: string) {
    const host = await this.host()
    return host ? `${host}/namespaces/${this.namespace(c)}/documents/${action}` : undefined
  }

  /** Create the index with this schema if it is missing; refuse one whose embedding does not match. */
  async ensure(dim: number) {
    const sleep = this.opts.sleep ?? realSleep
    const name = this.config.pinecone.index
    let info = await this.describe()
    if (!info)
      await this.call(
        "POST",
        `${API}/indexes`,
        {
          name,
          deployment: { deployment_type: "managed", cloud: this.config.pinecone.cloud, region: this.config.pinecone.region },
          schema: {
            fields: {
              chunk_text: { type: "string", full_text_search: { language: "en" }, embed: { model: this.config.embedder.model ?? PINECONE_MODEL, dimension: dim, metric: "cosine" } },
              text_de: { type: "string", full_text_search: { language: "de" } },
            },
          },
        },
        [409],
      )
    for (let i = 0; !info?.status.ready; i++) {
      if (i > 90) throw new Error(`pinecone index ${name} did not become ready`)
      await sleep(2000)
      info = await this.describe()
    }
    const have = info.schema?.fields?.chunk_text?.embed?.dimension
    if (have !== dim) throw new Error(`pinecone index ${name} embeds chunk_text with dimension ${have ?? "none"}, pinned embedder is ${dim}`)
  }

  async upsert(c: Collection, points: Point[]) {
    if (!points.length) return
    const url = await this.url(c, "upsert")
    if (!url) throw new Error("pinecone index is missing; call ensure() first")
    for (let i = 0; i < points.length; i += BATCH) await this.call("POST", url, { documents: points.slice(i, i + BATCH).map(document) })
    const ids = this.written.get(c) ?? new Set<string>()
    points.forEach((p) => ids.add(p.id))
    this.written.set(c, ids)
  }

  async remove(c: Collection, filter: Filter) {
    const clause = matchClause(filter)
    if (!clause) throw new Error("refusing to remove without a filter")
    const url = await this.url(c, "delete")
    if (url) await this.call("POST", url, { filter: clause }, [404])
    this.written.delete(c)
  }

  async search(c: Collection, q: Embedding, filter: Filter, limit: number): Promise<Hit[]> {
    const url = await this.url(c, "search")
    if (!url) return []
    const clause = matchClause(filter)
    const run = async (score_by: unknown) => {
      const res = await this.call("POST", url, { top_k: limit * 4, score_by: [score_by], include_fields: ["payload"], ...(clause ? { filter: clause } : {}) })
      return ((await res.json()) as { matches?: Stored[] }).matches ?? []
    }
    const lists = await Promise.all([
      run({ type: "embed", fields: ["chunk_text"], query: q.text }),
      run({ type: "text", fields: ["chunk_text", "text_de"], query: q.text.replace(/[^\p{L}\p{N}.,\- ]+/gu, " ").slice(0, 1000) }),
    ])
    const found = new Map(lists.flat().map((m) => [m._id, m]))
    return [...rrf(lists.map((l) => l.map((m) => m._id))).entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([id, score]) => ({ id, score, payload: decode(found.get(id)!) }))
  }

  async lookup(c: Collection, filter: Filter, limit: number) {
    const url = await this.url(c, "fetch")
    if (!url) return []
    const { id, ...rest } = filter
    const body = typeof id === "string" ? { ids: [id] } : { filter: matchClause(filter) }
    const out: Stored[] = []
    let token: string | undefined
    do {
      const res = await this.call(
        "POST",
        url,
        { ...body, include_fields: ["*"], ...(typeof id === "string" ? {} : { limit: Math.min(1000, limit - out.length) }), ...(token ? { pagination_token: token } : {}) },
        [404],
      )
      if (!res.ok) break
      const json = (await res.json()) as { documents?: Record<string, Stored>; pagination?: { next?: string } }
      out.push(...Object.values(json.documents ?? {}))
      token = json.pagination?.next
    } while (token && out.length < limit)
    // A fetch by id cannot also filter, so apply the rest here.
    return out
      .filter((d) => typeof id !== "string" || Object.entries(rest).every(([k, want]) => want === undefined || d[k] === want))
      .map(decode)
  }

  async count(c: Collection) {
    const host = await this.host()
    if (!host) return 0
    const json = (await (await this.call("POST", `${host}/describe_index_stats`, {})).json()) as { namespaces?: Record<string, { vectorCount?: number }> }
    return json.namespaces?.[this.namespace(c)]?.vectorCount ?? 0
  }

  /** Pinecone applies writes a little after acknowledging them. Wait until they show and the count stops moving. */
  async settle(c: Collection) {
    const sleep = this.opts.sleep ?? realSleep
    const atLeast = this.written.get(c)?.size ?? 0
    let last = -1
    for (let i = 0; i < 100; i++) {
      const n = await this.count(c)
      if (n === last && (n >= atLeast || i > 20)) return n
      last = n
      await sleep(3000)
    }
    return last
  }
}

/** Stands in for an embedder: Pinecone embeds the text itself when it is written or searched. */
export class PineconeEmbedder implements Embedder {
  readonly stub = false
  readonly id: string
  readonly dim: number
  constructor(config: Config) {
    this.dim = config.embedder.dim
    this.id = `pinecone-integrated/${config.embedder.model ?? PINECONE_MODEL}/${this.dim}`
  }

  async embed(texts: string[]): Promise<Embedding[]> {
    return texts.map((text) => ({ dense: [], sparse: { indices: [], values: [] }, text }))
  }
}
