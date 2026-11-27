/**
 * The books as a library the authoring model consults, instead of relying on what it remembers.
 *
 * The model says what it wants to know; each question is searched several ways, the results are fused, neighbouring
 * passages are joined into sections and read around, and the excerpts come back with their page.
 *
 * The retrieval ideas (query expansion, weighted reciprocal rank fusion, merging adjacent passages and expanding a
 * hit with its neighbours) are ported from Onyx, https://github.com/onyx-dot-app/onyx, MIT licence; see
 * NOTICE-onyx.md in this package.
 */
import { existsSync } from "node:fs"
import { basename, join } from "node:path"
import { bookDir } from "../books/books"
import { paths, type Config } from "../config"
import { completeJson, type Generator } from "../generator"
import { readJson } from "../util"
import type { ResearchTools } from "./tools"
import type { Chunk } from "./types"

/** Reciprocal rank fusion constant and query weights, as Onyx sets them. */
const RRF_K = 50
const WEIGHT = { question: 1.3, keywords: 1.0 }

export function weightedRrf<T>(ranked: T[][], weights: number[], id: (item: T) => string): T[] {
  const score = new Map<string, number>()
  const item = new Map<string, T>()
  ranked.forEach((list, source) =>
    list.forEach((x, rank) => {
      score.set(id(x), (score.get(id(x)) ?? 0) + weights[source]! / (RRF_K + rank + 1))
      if (!item.has(id(x))) item.set(id(x), x)
    }),
  )
  return [...score.entries()].sort((a, b) => b[1] - a[1]).map(([key]) => item.get(key)!)
}

export interface Question {
  ask: string
  /** Short keyword searches for the same thing, in the languages of the books. */
  keywords: string[]
}

export interface Section {
  doc_id: string
  title: string
  edition: string
  pages: string
  heading: string
  text: string
  chunk_ids: string[]
  /** Why the numbers here need a look at the printed page before they are trusted. */
  flags: string[]
  /** Pictures of the pages that carry a figure or a table, as printed. */
  pictures: string[]
}

const chunkLists = new Map<string, Chunk[]>()
function bookChunks(config: Config, docId: string): Chunk[] {
  const file = join(paths(config).index, "chunks", config.domain, `${docId}.json`)
  let list = chunkLists.get(file)
  if (!list) {
    list = readJson<Chunk[]>(file) ?? []
    chunkLists.set(file, list)
  }
  return list
}

export const pagePicture = (config: Config, docId: string, page: number) =>
  join(bookDir(config, { doc_id: docId }), "pages", `p${String(page).padStart(4, "0")}.jpg`)

const hasVisual = (c: Chunk) => Boolean(c.images?.length) || c.kind === "table" || c.flags.length > 0

const toSection = (config: Config, chunks: Chunk[]): Section => {
  const pages = chunks.map((c) => c.page).filter((p): p is number => p !== null)
  const first = pages.length ? Math.min(...pages) : null
  const last = pages.length ? Math.max(...pages) : null
  return {
    doc_id: chunks[0]!.doc_id,
    title: chunks[0]!.title,
    edition: chunks[0]!.edition,
    pages: first === null ? "" : first === last ? `p.${first}` : `p.${first}-${last}`,
    heading: chunks[0]!.section,
    text: chunks.map((c) => c.text).join("\n\n"),
    chunk_ids: chunks.map((c) => c.id),
    flags: [...new Set(chunks.flatMap((c) => c.flags))],
    pictures: [...new Set(chunks.filter((c) => c.page !== null && hasVisual(c)).map((c) => pagePicture(config, c.doc_id, c.page!)))].filter((f) => existsSync(f)),
  }
}

/**
 * Hits in rank order become sections: each is widened by `around` neighbours on both sides, and ranges that touch or
 * overlap are joined, keeping the place of the best hit among them.
 */
export function sectionsFor(config: Config, hits: Chunk[], around = 1): Section[] {
  const spans: { doc: string; from: number; to: number; rank: number }[] = []
  const alone: { section: Section; rank: number }[] = []
  hits.forEach((hit, rank) => {
    const at = bookChunks(config, hit.doc_id).findIndex((c) => c.id === hit.id)
    if (at < 0) return alone.push({ section: toSection(config, [hit]), rank })
    let span = { doc: hit.doc_id, from: Math.max(0, at - around), to: Math.min(bookChunks(config, hit.doc_id).length - 1, at + around), rank }
    for (let i = spans.length - 1; i >= 0; i--) {
      const s = spans[i]!
      if (s.doc !== span.doc || span.from > s.to + 1 || s.from > span.to + 1) continue
      span = { doc: span.doc, from: Math.min(s.from, span.from), to: Math.max(s.to, span.to), rank: Math.min(s.rank, span.rank) }
      spans.splice(i, 1)
    }
    spans.push(span)
  })
  return [...spans.map((s) => ({ section: toSection(config, bookChunks(config, s.doc).slice(s.from, s.to + 1)), rank: s.rank })), ...alone]
    .sort((a, b) => a.rank - b.rank)
    .map((x) => x.section)
}

/** Search one question every way it was phrased and return the best passages. */
export async function lookUp(tools: ResearchTools, q: Question, limit = 4): Promise<Chunk[]> {
  const phrasings = [q.ask, ...q.keywords.slice(0, 3)].filter((s) => s.trim())
  const lists = await Promise.all(phrasings.map((p) => tools.passages(p, limit * 3)))
  const weights = phrasings.map((_, i) => (i === 0 ? WEIGHT.question : WEIGHT.keywords))
  return weightedRrf(lists, weights, (c) => c.id).slice(0, limit)
}

const ASK = `Write the questions in English. You are about to design and check a CAD task and may consult engineering books (mechanical design textbooks and handbooks; one of them is German).
List what you would look up before trusting your memory: governing rules and limits, how the parts are normally proportioned, fits and tolerances,
typical mistakes, and how the result would be inspected. Reply with JSON only:
{"questions":[{"ask": one specific question as a full sentence, "keywords": [2 or 3 short search phrases; make one of them German]}]}
At most six questions.`

function validQuestions(v: unknown): Question[] {
  const list = (v as { questions?: unknown }).questions
  if (!Array.isArray(list) || !list.length) throw new Error('expected {"questions":[...]}')
  return (list as Question[]).slice(0, 6).map((q) => {
    if (typeof q?.ask !== "string" || !q.ask.trim()) throw new Error("each question needs ask")
    return { ask: q.ask, keywords: Array.isArray(q.keywords) ? q.keywords.map(String) : [] }
  })
}

export interface Consultation {
  subject: string
  questions: Question[]
  sections: Section[]
}

/** The model asks, the library answers with excerpts. Bounded so it fits in a prompt. */
export async function consult(opts: { config: Config; tools: ResearchTools; generator: Generator; subject: string; maxChars?: number }): Promise<Consultation> {
  const budget = opts.maxChars ?? 24_000
  const questions = await completeJson(opts.generator, ASK, opts.subject, validQuestions)
  const found = await Promise.all(questions.map((q) => lookUp(opts.tools, q, 3)))
  // Take every question's best passage before any question's second, so no question crowds the others out.
  const hits: Chunk[] = []
  for (let rank = 0; rank < 3; rank++) for (const list of found) if (list[rank] && !hits.some((h) => h.id === list[rank]!.id)) hits.push(list[rank]!)
  const sections: Section[] = []
  let used = 0
  for (const s of sectionsFor(opts.config, hits, 1)) {
    const text = s.text.slice(0, 5000)
    if (used + text.length > budget) continue
    used += text.length
    sections.push({ ...s, text })
  }
  return { subject: opts.subject, questions, sections }
}

/** Excerpts as the model and the operator read them. */
export function cite(sections: Section[]): string {
  return sections
    .map((s, i) => {
      const seen = s.pictures.length ? `\n(a picture of this page may be attached as ${s.pictures.map((f) => `${s.doc_id}/${basename(f)}`).join(", ")}: read figures and tables from it)` : ""
      const warn = s.flags.length ? `\n(numbers here are unverified until checked on the page: ${s.flags.join(", ")})` : ""
      return `[${i + 1}] ${s.title}, ${s.edition}, ${s.pages} — ${s.heading}${warn}${seen}\n${s.text}`
    })
    .join("\n\n---\n\n")
}

/** The page pictures worth attaching to an authoring call: best sections first, a few at most. */
export const picturesFrom = (sections: Section[], max = 5) => [...new Set(sections.flatMap((s) => s.pictures.slice(0, 2)))].slice(0, max)

/** Pages of one book as converted, for reading a stretch in order. */
export function readPages(config: Config, docId: string, page: number, count = 2) {
  const chunks = bookChunks(config, docId).filter((c) => c.page !== null && c.page >= page && c.page < page + Math.min(Math.max(count, 1), 8))
  if (!chunks.length) return { found: false as const, reason: `no text for ${docId} page ${page}; check the doc_id and use research_contents for page numbers` }
  return { found: true as const, ...toSection(config, chunks), page_pictures: [...new Set(chunks.map((c) => pagePicture(config, docId, c.page!)))] }
}

/** A book's table of contents with page numbers, optionally only the entries that mention a word. */
export function contents(config: Config, docId: string, filter?: string) {
  const info = readJson<{ pages: number; toc: { level: number; title: string; page: number }[] }>(
    join(bookDir(config, { doc_id: docId }), "convert.json"),
  )
  if (!info) return { found: false as const, reason: `no converted book ${docId} in domain ${config.domain}` }
  const wanted = filter?.toLowerCase()
  const entries = info.toc.filter((e) => !wanted || e.title.toLowerCase().includes(wanted))
  return { found: true as const, doc_id: docId, pages: info.pages, entries: entries.slice(0, 200), total_entries: entries.length }
}
