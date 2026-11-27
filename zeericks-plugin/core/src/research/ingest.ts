import { existsSync, readFileSync } from "node:fs"
import { dirname, extname, join, resolve } from "node:path"
import { bookDir, domainOf, selectSources } from "../books/books"
import { paths, type Config } from "../config"
import type { Generator } from "../generator"
import { readJson, sha256, writeJson, nowIso } from "../util"
import { extractCards } from "./cards"
import { chunkText } from "./chunk"
import type { Embedder } from "./embed"
import type { Collection, VectorStore } from "./store"
import type { Chunk, Manifest, SourceEntry } from "./types"

export { clauseKey, chunkText, partNumbers, splitPages } from "./chunk"
export { extractRuleCards, numbersAppearIn, ruleEmbedText } from "./cards"

export function loadManifest(file: string): Manifest {
  const m = JSON.parse(readFileSync(file, "utf8")) as Manifest
  if (!Array.isArray(m.sources) || m.sources.length === 0) throw new Error("manifest has no sources")
  const required = ["doc_id", "path", "title", "authors", "publisher", "edition", "date", "authority", "language"] as const
  const ids = new Set<string>()
  for (const s of m.sources) {
    for (const k of required) if (s[k] === undefined || s[k] === "") throw new Error(`manifest source ${s.doc_id ?? "?"} is missing ${k}`)
    if (ids.has(s.doc_id)) throw new Error(`duplicate doc_id ${s.doc_id}`)
    ids.add(s.doc_id)
  }
  return m
}

/** The text of a source: a .txt or .md file itself, or the markdown a PDF was converted to. */
export function readSource(config: Config, src: SourceEntry, file: string): { bytes: Uint8Array; text: string } {
  const bytes = readFileSync(file)
  if (extname(file).toLowerCase() !== ".pdf") return { bytes, text: bytes.toString() }
  const md = join(bookDir(config, src), "book.md")
  if (!existsSync(md)) throw new Error(`not converted yet; run: zeericks1 books convert --only ${src.doc_id}`)
  return { bytes, text: readFileSync(md, "utf8") }
}

export const chunkEmbedText = (c: Chunk) => `${c.title} ${c.section} ${c.text}`

export const chunksFile = (config: Config, domain: string, docId: string) => join(paths(config).index, "chunks", domain, `${docId}.json`)

/** The passages of the ingested books, as they were indexed. */
export function localChunks(config: Config, manifestPath: string, only?: string[]): Chunk[] {
  const manifest = existsSync(manifestPath) ? loadManifest(manifestPath) : { sources: [] }
  return selectSources(config, manifest, { domain: config.domain, only }).flatMap(
    (s) => readJson<Chunk[]>(chunksFile(config, config.domain, s.doc_id)) ?? [],
  )
}

export interface IngestReport {
  at: string
  store: string
  embedder: string
  embedder_stub: boolean
  domain: string
  docs: number
  chunks: number
  rules: number
  flagged_tables: number
  flagged_chunks: number
  rule_cards_needing_check: number
  synthetic: boolean
  skipped: string[]
}

export async function ingest(opts: {
  config: Config
  manifestPath: string
  store: VectorStore
  embedder: Embedder
  /** When given, rule cards are extracted from every passage as it is ingested. */
  generator?: Generator
  /** Ingest only these doc ids. */
  only?: string[]
  /** Write these books again even though nothing about them changed. */
  force?: boolean | string[]
  log?: (line: string) => void
}): Promise<IngestReport> {
  const { config, store, embedder, generator, log } = opts
  const manifest = loadManifest(opts.manifestPath)
  await store.ensure(embedder.dim)
  const report: IngestReport = {
    at: nowIso(), store: store.kind, embedder: embedder.id, embedder_stub: embedder.stub, domain: config.domain,
    docs: 0, chunks: 0, rules: 0, flagged_tables: 0, flagged_chunks: 0, rule_cards_needing_check: 0, synthetic: false, skipped: [],
  }
  // Only books of the workspace's domain: other domains have their own namespaces.
  for (const src of selectSources(config, manifest, { domain: config.domain, only: opts.only })) {
    const file = resolve(dirname(opts.manifestPath), src.path)
    let parsed: ReturnType<typeof readSource>
    try {
      parsed = readSource(config, src, file)
    } catch (e) {
      report.skipped.push(`${src.doc_id}: ${(e as Error).message}`)
      continue
    }
    if (src.content_hash && src.content_hash !== sha256(parsed.bytes)) throw new Error(`${src.doc_id}: content hash differs from the manifest (file changed?)`)
    const chunks = chunkText(src, sha256(parsed.text), parsed.text)
    log?.(`${src.doc_id}: ${chunks.length} passages`)
    const recordFile = join(bookDir(config, src), "indexed.json")
    const listFile = chunksFile(config, domainOf(config, src), src.doc_id)
    const before = readJson<Chunk[]>(listFile)
    const done = readJson<{ store?: string; embedder?: string }>(recordFile)
    const forced = opts.force === true || (Array.isArray(opts.force) && opts.force.includes(src.doc_id))
    // Writing a passage costs an embedding, so only passages that differ from what this store already holds are written.
    // The whole-file hash is left out of the comparison: it changes with any page.
    const form = (c: Chunk) => JSON.stringify({ ...c, content_hash: "" })
    const held = new Map((before ?? []).map((c) => [c.id, form(c)]))
    const unchanged = chunks.filter((c) => held.get(c.id) === form(c))
    const sameStore =
      !forced &&
      done?.store === store.kind &&
      done.embedder === embedder.id &&
      unchanged.length > 0 &&
      (await store.lookup("chunks", { id: unchanged[unchanged.length - 1]!.id }, 1)).length === 1
    const now = new Set(chunks.map((c) => c.id))
    const gone = [...held.keys()].filter((id) => !now.has(id))
    if (!sameStore) await store.remove("chunks", { doc_id: src.doc_id })
    else for (let i = 0; i < gone.length; i += 100) await store.remove("chunks", { id: gone.slice(i, i + 100) })
    if (gone.length) await store.remove("rules", { source_id: src.doc_id })
    const write = sameStore ? chunks.filter((c) => held.get(c.id) !== form(c)) : chunks
    if (sameStore) log?.(`${src.doc_id}: ${write.length} changed passage(s) to write, ${gone.length} to remove`)
    for (let i = 0; i < write.length; i += 200) {
      const slice = write.slice(i, i + 200)
      const embeds = await embedder.embed(slice.map(chunkEmbedText))
      await store.upsert("chunks", slice.map((c, j) => ({ id: c.id, payload: { ...c }, vec: embeds[j]! })))
      log?.(`${src.doc_id}: ${Math.min(i + 200, write.length)}/${write.length} written`)
    }
    writeJson(recordFile, { at: nowIso(), chunks: chunks.length, store: store.kind, embedder: embedder.id })
    writeJson(listFile, chunks)
    report.docs++
    report.chunks += chunks.length
    report.flagged_tables += chunks.filter((c) => c.flags.includes("numeric_table_unchecked")).length
    report.flagged_chunks += chunks.filter((c) => c.flags.length > 0).length
    report.synthetic ||= src.synthetic === true
    if (!generator) continue
    const cards = await extractCards({ config, chunks, generator, store, embedder, batch: 1, parallel: 1, log })
    report.rules += cards.cards
    report.rule_cards_needing_check += cards.needing_check
    report.skipped.push(...cards.failed.map((f) => `rule extraction failed: ${f}`))
  }
  await store.settle?.("chunks")
  writeJson(join(paths(config).index, "ingest.json"), report)
  return report
}

/** Operator records that a chunk or rule card was checked against its printed page. Required before a flagged number can be scored. */
export function markChecked(config: Config, id: string) {
  const file = join(paths(config).index, "checked.json")
  const cur = readJson<{ ids: string[] }>(file) ?? { ids: [] }
  if (!cur.ids.includes(id)) cur.ids.push(id)
  writeJson(file, cur)
}

export const checkedIds = (config: Config): Set<string> => new Set(readJson<{ ids: string[] }>(join(paths(config).index, "checked.json"))?.ids ?? [])

export type { Collection }
