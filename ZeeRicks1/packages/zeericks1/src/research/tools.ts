import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { paths, type Config } from "../config"
import { contents, pagePicture, readPages } from "./library"
import { checkedIds, clauseKey, partNumbers } from "./ingest"
import type { Embedder } from "./embed"
import type { Payload, VectorStore } from "./store"
import type { Chunk, Evidence, Filter, RuleCard } from "./types"

/**
 * The only readers of the index. Stages call these directly; OpenCode's agents get the same functions through
 * the stdio MCP server in mcp.ts, so there is one implementation.
 */
export class ResearchTools {
  private checked: Set<string>
  constructor(
    private readonly config: Config,
    readonly store: VectorStore,
    readonly embedder: Embedder,
  ) {
    this.checked = checkedIds(config)
  }

  refreshChecked() {
    this.checked = checkedIds(this.config)
  }

  research_read(input: { doc_id: string; page: number; pages?: number }) {
    return readPages(this.config, input.doc_id, input.page, input.pages)
  }

  /** The printed page itself; the MCP server sends `images` as pictures the model can see. */
  research_page(input: { doc_id: string; page: number }) {
    const file = pagePicture(this.config, input.doc_id, input.page)
    if (!/^[a-z0-9-]+$/.test(input.doc_id) || !existsSync(file)) return { found: false, reason: `no page picture for ${input.doc_id} page ${input.page}` }
    return { found: true, doc_id: input.doc_id, page: input.page, images: [{ mimeType: "image/jpeg", data: readFileSync(file).toString("base64") }] }
  }

  research_contents(input: { doc_id?: string; filter?: string }) {
    if (input.doc_id) return contents(this.config, input.doc_id, input.filter)
    const dir = join(paths(this.config).index, "chunks", this.config.domain)
    return { books: existsSync(dir) ? readdirSync(dir).map((f) => f.replace(/\.json$/, "")) : [] }
  }

  /** The stored passages behind a search, for reading rule cards out of them. */
  async passages(query: string, limit: number): Promise<Chunk[]> {
    const [vec] = await this.embedder.embed([query])
    return (await this.store.search("chunks", vec!, {}, limit)).map((h) => h.payload as unknown as Chunk)
  }

  private evidence(p: Payload): Evidence {
    const c = p as unknown as Chunk
    return {
      found: true,
      chunk_id: c.id,
      text: c.text,
      source: { doc_id: c.doc_id, title: c.title, authors: c.authors, publisher: c.publisher, authority: c.authority },
      edition: c.edition,
      locator: c.locator,
      page: c.page,
      checksum: c.checksum,
      flags: c.flags,
      checked: this.checked.has(c.id),
      synthetic: c.synthetic,
    }
  }

  /** Cards become usable for scored limits only once their chunk or the card itself was checked against the page. */
  cardNeedsCheck(r: RuleCard) {
    return r.needs_page_check && !this.checked.has(r.chunk_id) && !this.checked.has(r.id)
  }

  async research_search(input: { query: string; edition?: string; authority?: string; language?: string; doc_id?: string; limit?: number }) {
    const limit = Math.min(input.limit ?? 8, 25)
    const filter: Filter = { edition: input.edition, authority: input.authority, language: input.language, doc_id: input.doc_id }
    const exact = await this.exactForQuery(input.query, filter, limit)
    const [vec] = await this.embedder.embed([input.query])
    const hits = await this.store.search("chunks", vec!, filter, limit)
    const seen = new Set(exact.map((e) => e.chunk_id))
    const ranked = [...exact.map((e) => ({ ...e, exact: true, score: 1 })), ...hits.filter((h) => !seen.has(h.id)).map((h) => ({ ...this.evidence(h.payload), exact: false, score: h.score }))].slice(0, limit)
    const editions = new Map<string, Set<string>>()
    for (const r of ranked) editions.set(`${r.source.doc_id}|${r.locator.replace(/^p\.\d+\s*/, "")}`, (editions.get(`${r.source.doc_id}|${r.locator.replace(/^p\.\d+\s*/, "")}`) ?? new Set()).add(r.edition))
    const conflicts = [...editions.entries()].filter(([, e]) => e.size > 1).map(([k, e]) => `${k} appears in editions ${[...e].join(", ")}; pick one with the edition filter`)
    return { query: input.query, hits: ranked, conflicts }
  }

  /** Exact clause, table or part-number references in the query outrank semantic hits. */
  private async exactForQuery(query: string, filter: Filter, limit: number): Promise<Evidence[]> {
    const keys = new Set<string>()
    for (const m of query.matchAll(/\bTable\s+[A-Z]?\d+(?:[-.]\d+)*[A-Za-z]?\b/gi)) keys.add(clauseKey(m[0]))
    for (const m of query.matchAll(/(?<![\w.])\d+(?:\.\d+){1,5}(?![\w.])/g)) keys.add(m[0])
    const out: Evidence[] = []
    for (const k of keys) out.push(...(await this.store.lookup("chunks", { ...filter, clause_key: k }, limit)).map((p) => this.evidence(p)))
    for (const pn of partNumbers(query)) out.push(...(await this.store.lookup("chunks", { ...filter, part_numbers: pn }, limit)).map((p) => this.evidence(p)))
    return out
  }

  async rule_search(input: { query: string; edition?: string; source_id?: string; include_unchecked?: boolean; limit?: number }) {
    const limit = Math.min(input.limit ?? 8, 25)
    const [vec] = await this.embedder.embed([input.query])
    const hits = await this.store.search("rules", vec!, { edition: input.edition, source_id: input.source_id }, limit * 2)
    const cards = hits.map((h) => ({ card: h.payload as unknown as RuleCard, score: h.score }))
    const usable = input.include_unchecked ? cards : cards.filter((c) => !this.cardNeedsCheck(c.card))
    return {
      query: input.query,
      cards: usable.slice(0, limit).map(({ card, score }) => ({ ...card, needs_page_check: this.cardNeedsCheck(card), score })),
      withheld_for_page_check: cards.length - usable.length,
    }
  }

  async research_fetch(input: { chunk_id?: string; doc_id?: string; edition?: string; clause?: string; table?: string; part_number?: string }): Promise<{ found: false; reason: string } | { found: true; evidence: Evidence[] }> {
    const filter: Filter = { doc_id: input.doc_id, edition: input.edition }
    let rows: Payload[] = []
    if (input.chunk_id) rows = await this.store.lookup("chunks", { ...filter, id: input.chunk_id } as Filter, 5)
    else if (input.clause) rows = await this.store.lookup("chunks", { ...filter, clause_key: clauseKey(input.clause) }, 10)
    else if (input.table) rows = await this.store.lookup("chunks", { ...filter, clause_key: clauseKey(/^table/i.test(input.table) ? input.table : `Table ${input.table}`) }, 10)
    else if (input.part_number) rows = await this.store.lookup("chunks", { ...filter, part_numbers: input.part_number.toLowerCase().replace(/[\s-]+/g, "") }, 10)
    else return { found: false, reason: "give chunk_id, clause, table or part_number" }
    return rows.length ? { found: true, evidence: rows.map((p) => this.evidence(p)) } : { found: false, reason: "no chunk matches that exact reference" }
  }
}

export const TOOL_DEFS = [
  {
    name: "research_read",
    description: "Read a book in order: the converted text of up to 8 pages from `page`, with the page pictures to check numbers against print.",
    inputSchema: { type: "object", properties: { doc_id: { type: "string" }, page: { type: "number" }, pages: { type: "number" } }, required: ["doc_id", "page"] },
  },
  {
    name: "research_page",
    description: "Look at one printed page of a book as a picture. Use it for any figure, drawing or table, and to check numbers the text marks as unverified.",
    inputSchema: { type: "object", properties: { doc_id: { type: "string" }, page: { type: "number" } }, required: ["doc_id", "page"] },
  },
  {
    name: "research_contents",
    description: "A book's table of contents with page numbers. `filter` keeps entries mentioning a word. Without doc_id, lists the books.",
    inputSchema: { type: "object", properties: { doc_id: { type: "string" }, filter: { type: "string" } } },
  },
  {
    name: "research_search",
    description: "Search the operator's engineering books (use it on your own, whenever engineering knowledge is needed). The books are English except Roloff/Matek (doc_id roloff-matek-22), which is German: search it with German terms too, and report in English. Exact clause, table or part-number references in the query are returned first. Filter by edition, authority, language or doc_id.",
    inputSchema: { type: "object", properties: { query: { type: "string" }, edition: { type: "string" }, authority: { type: "string", enum: ["standard", "handbook", "maker", "textbook", "public"] }, language: { type: "string" }, doc_id: { type: "string" }, limit: { type: "number" } }, required: ["query"] },
  },
  {
    name: "rule_search",
    description: "Search extracted design-rule cards. Cards with uncertain numbers are withheld until checked against their printed page unless include_unchecked is set.",
    inputSchema: { type: "object", properties: { query: { type: "string" }, edition: { type: "string" }, source_id: { type: "string" }, include_unchecked: { type: "boolean" }, limit: { type: "number" } }, required: ["query"] },
  },
  {
    name: "research_fetch",
    description: "Exact evidence by chunk_id, or by clause / table / part_number with optional doc_id and edition. Returns text, source, edition, locator and checksum.",
    inputSchema: { type: "object", properties: { chunk_id: { type: "string" }, doc_id: { type: "string" }, edition: { type: "string" }, clause: { type: "string" }, table: { type: "string" }, part_number: { type: "string" } } },
  },
] as const

export async function callTool(tools: ResearchTools, name: string, args: Record<string, unknown>) {
  if (name === "research_search") return tools.research_search(args as Parameters<ResearchTools["research_search"]>[0])
  if (name === "rule_search") return tools.rule_search(args as Parameters<ResearchTools["rule_search"]>[0])
  if (name === "research_fetch") return tools.research_fetch(args as Parameters<ResearchTools["research_fetch"]>[0])
  if (name === "research_read") return tools.research_read(args as { doc_id: string; page: number; pages?: number })
  if (name === "research_page") return tools.research_page(args as { doc_id: string; page: number })
  if (name === "research_contents") return tools.research_contents(args as { doc_id?: string; filter?: string })
  throw new Error(`unknown tool ${name}`)
}
