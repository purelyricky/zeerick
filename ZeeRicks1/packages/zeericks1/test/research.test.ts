import { describe, expect, test } from "bun:test"
import { ingest } from "../src/research/ingest"
import { HashEmbedder } from "../src/research/embed"
import { InMemoryStore, QdrantStore } from "../src/research/store"
import { synthGenerator, synthIndex, synthWorkspace } from "./fixtures"

describe("research (SYNTHETIC fixture corpus, in-memory store)", () => {
  test("synthetic fixture: ingest twice leaves no duplicates", async () => {
    const ws = synthWorkspace()
    const store = new InMemoryStore("memory", true)
    const embedder = new HashEmbedder(256)
    const run = () => ingest({ config: ws.config, manifestPath: ws.manifest, store, embedder, generator: synthGenerator() })
    const first = await run()
    const chunks = await store.count("chunks")
    const rules = await store.count("rules")
    await run()
    expect(await store.count("chunks")).toBe(chunks)
    expect(await store.count("rules")).toBe(rules)
    expect(first.synthetic).toBe(true)
    expect(chunks).toBeGreaterThan(4)
  })

  test("synthetic fixture: exact clause fetch returns the right page and edition", async () => {
    const { tools } = await synthIndex()
    const r = await tools.research_fetch({ doc_id: "synth-handbook-a", clause: "6.3" })
    expect(r.found).toBe(true)
    if (!r.found) return
    expect(r.evidence[0]!.locator).toBe("p.2 §6.3")
    expect(r.evidence[0]!.edition).toBe("S1")
    expect(r.evidence[0]!.checksum).toHaveLength(64)
    expect(r.evidence[0]!.text).toContain("1.5 times the widget width")
  })

  test("synthetic fixture: table lookup works with either separator and the numeric table is flagged for a page check", async () => {
    const { tools, report } = await synthIndex()
    for (const t of ["Table 4-2", "table 4.2", "4-2"]) {
      const r = await tools.research_fetch({ doc_id: "synth-handbook-a", table: t })
      expect(r.found).toBe(true)
      if (r.found) expect(r.evidence[0]!.flags).toContain("numeric_table_unchecked")
    }
    expect(report.flagged_tables).toBeGreaterThanOrEqual(1)
  })

  test("synthetic fixture: part number lookup and exact reference outranks semantic hits", async () => {
    const { tools } = await synthIndex()
    const r = await tools.research_fetch({ part_number: "WX-4410" })
    expect(r.found).toBe(true)
    const s = await tools.research_search({ query: "clearance for Table 4-2" })
    expect(s.hits[0]!.exact).toBe(true)
    expect(s.hits[0]!.locator).toContain("Table 4-2")
  })

  test("synthetic fixture: hybrid search finds the seat-depth rule in both books and filters by authority", async () => {
    const { tools } = await synthIndex()
    const s = await tools.research_search({ query: "widget seat depth minimum times width" })
    expect(new Set(s.hits.map((h) => h.source.doc_id))).toEqual(new Set(["synth-handbook-a", "synth-maker-b"]))
    const m = await tools.research_search({ query: "widget seat depth", authority: "maker" })
    expect(m.hits.every((h) => h.source.authority === "maker")).toBe(true)
  })

  test("synthetic fixture: a rule card whose number is not in the source text is withheld until checked", async () => {
    const { tools, report, config } = await synthIndex()
    expect(report.rule_cards_needing_check).toBe(1)
    const usable = await tools.rule_search({ query: "seat depth widget" })
    expect(usable.cards.map((c) => c.limit?.value)).toEqual([1.5])
    expect(usable.withheld_for_page_check).toBe(1)
    const all = await tools.rule_search({ query: "seat depth widget", include_unchecked: true })
    expect(all.cards.map((c) => c.limit?.value).sort()).toEqual([1.5, 99])
    expect(config.workspace).toContain("zr1-")
  })

  test("synthetic fixture: unknown exact reference says so instead of guessing", async () => {
    const { tools } = await synthIndex()
    const r = await tools.research_fetch({ doc_id: "synth-handbook-a", clause: "99.9" })
    expect(r.found).toBe(false)
  })
})

describe("QdrantStore request shapes (FIXTURE fetch, no live Qdrant)", () => {
  test("fixture fetch: creates hybrid collections, upserts with named vectors and queries with RRF fusion", async () => {
    const calls: { method: string; url: string; body?: any }[] = []
    const fake = async (url: string, init: RequestInit) => {
      calls.push({ method: init.method ?? "GET", url, body: init.body ? JSON.parse(String(init.body)) : undefined })
      if ((init.method ?? "GET") === "GET") return new Response("{}", { status: 404 })
      if (url.endsWith("/points/query")) return Response.json({ result: { points: [{ id: "x", score: 0.5, payload: { a: 1 } }] } })
      return Response.json({ result: true })
    }
    const store = new QdrantStore("https://q.example", "k", "zr", fake)
    await store.ensure(256)
    const create = calls.find((c) => c.method === "PUT" && c.url.endsWith("/collections/zr_chunks"))!
    expect(create.body.vectors.dense).toEqual({ size: 256, distance: "Cosine" })
    expect(create.body.sparse_vectors.lex.modifier).toBe("idf")
    const e = (await new HashEmbedder(256).embed(["seat depth"]))[0]!
    await store.upsert("chunks", [{ id: "00000000-0000-0000-0000-000000000001", payload: { doc_id: "d" }, vec: e }])
    const up = calls.find((c) => c.url.includes("/points?wait=true"))!
    expect(Object.keys(up.body.points[0].vector).sort()).toEqual(["dense", "lex"])
    const hits = await store.search("chunks", e, { edition: "S1", authority: ["handbook", "maker"] }, 5)
    const q = calls.find((c) => c.url.endsWith("/points/query"))!
    expect(q.body.query).toEqual({ fusion: "rrf" })
    expect(q.body.prefetch).toHaveLength(2)
    expect(q.body.filter.must).toEqual([{ key: "edition", match: { value: "S1" } }, { key: "authority", match: { any: ["handbook", "maker"] } }])
    expect(hits[0]!.id).toBe("x")
  })

  test("fixture fetch: refuses a collection whose dimension differs from the pinned embedder", async () => {
    const fake = async () => Response.json({ result: { config: { params: { vectors: { dense: { size: 1024 } } } } } })
    await expect(new QdrantStore("https://q.example", undefined, "zr", fake).ensure(256)).rejects.toThrow(/dimension 1024/)
  })
})
