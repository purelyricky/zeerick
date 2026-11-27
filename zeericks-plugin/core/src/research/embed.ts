import type { Config } from "../config"
import { sha256 } from "../util"
import { PineconeEmbedder } from "./pinecone"

export interface SparseVec { indices: number[]; values: number[] }
/** `text` is kept for stores that embed on their own side. */
export interface Embedding { dense: number[]; sparse: SparseVec; text: string }

export interface Embedder {
  /** Pinned identity: model, revision and dimension. Recorded in the index report. */
  readonly id: string
  readonly dim: number
  /** True for the local hashing stand-in. It has no semantic knowledge; lexical overlap only. */
  readonly stub: boolean
  embed(texts: string[]): Promise<Embedding[]>
}

export const tokenize = (text: string) =>
  (text.toLowerCase().normalize("NFKD").match(/[a-z0-9]+(?:[.,][0-9]+)*|[^\sa-z0-9]/g) ?? []).filter((t) => /[a-z0-9]/.test(t))

function fnv1a(s: string) {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h >>> 0
}

export function sparseOf(tokens: string[]): SparseVec {
  const tf = new Map<number, number>()
  for (const t of tokens) {
    const i = fnv1a(t) & 0x7fffffff
    tf.set(i, (tf.get(i) ?? 0) + 1)
  }
  const entries = [...tf.entries()].sort((a, b) => a[0] - b[0])
  return { indices: entries.map(([i]) => i), values: entries.map(([, c]) => 1 + Math.log(c)) }
}

/** Deterministic signed feature hashing of unigrams and bigrams, L2 normalised. Local, offline, no semantics. */
export class HashEmbedder implements Embedder {
  readonly stub = true
  readonly id: string
  constructor(readonly dim = 512) {
    this.id = `hash-v1/${dim}`
  }
  async embed(texts: string[]): Promise<Embedding[]> {
    return texts.map((text) => {
      const tokens = tokenize(text)
      const v = new Array<number>(this.dim).fill(0)
      const add = (f: string, w: number) => {
        const h = fnv1a(f)
        v[h % this.dim]! += (h & 0x80000000 ? -1 : 1) * w
      }
      tokens.forEach((t, i) => {
        add(t, 1)
        if (i > 0) add(`${tokens[i - 1]} ${t}`, 0.5)
      })
      const norm = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1
      return { dense: v.map((x) => x / norm), sparse: sparseOf(tokens), text }
    })
  }
}

/** OpenAI-compatible /embeddings endpoint. Pin model and dimension in config; the index records both. */
export class RemoteEmbedder implements Embedder {
  readonly stub = false
  readonly id: string
  constructor(
    readonly dim: number,
    private readonly model: string,
    private readonly baseUrl: string,
    private readonly key: string,
    private readonly doFetch: typeof fetch = fetch,
  ) {
    this.id = `${model}/${dim}`
  }
  async embed(texts: string[]): Promise<Embedding[]> {
    const out: Embedding[] = []
    for (let i = 0; i < texts.length; i += 64) {
      const batch = texts.slice(i, i + 64)
      const res = await this.doFetch(`${this.baseUrl}/embeddings`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.key}` },
        body: JSON.stringify({ model: this.model, input: batch, dimensions: this.dim }),
      })
      if (!res.ok) throw new Error(`embedding request failed: HTTP ${res.status}`)
      const json = (await res.json()) as { data: { embedding: number[] }[] }
      json.data.forEach((d, j) => {
        if (d.embedding.length !== this.dim) throw new Error(`embedding dimension ${d.embedding.length} != pinned ${this.dim}`)
        out.push({ dense: d.embedding, sparse: sparseOf(tokenize(batch[j]!)), text: batch[j]! })
      })
    }
    return out
  }
}

export function makeEmbedder(config: Config, env: Record<string, string | undefined> = process.env): Embedder {
  const e = config.embedder
  if (e.kind === "hash") return new HashEmbedder(e.dim)
  if (e.kind === "pinecone") return new PineconeEmbedder(config)
  const key = e.api_key_env ? env[e.api_key_env] : undefined
  if (!e.model || !e.base_url || !key) throw new Error("embedder openai-compatible needs model, base_url and the api key env var")
  return new RemoteEmbedder(e.dim, e.model, e.base_url, key)
}

/** UUID-shaped, content-derived point id: re-ingesting the same chunk overwrites instead of duplicating. */
export const pointId = (seed: string) => {
  const h = sha256(seed)
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`
}
