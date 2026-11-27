import { describe, expect, test } from "bun:test"
import { consult, cite, lookUp, sectionsFor, weightedRrf } from "../src/research/library"
import { scriptedGenerator } from "../src/generator"
import { chunkText } from "../src/research/chunk"
import { synthIndex } from "./fixtures"

const book = { doc_id: "d", path: "d.pdf", title: "T", authors: ["A"], publisher: "P", edition: "1", date: "2020", authority: "handbook" as const, language: "en" }

describe("library (SYNTHETIC fixtures)", () => {
  test("weighted fusion ranks an item found by both lists above one found by a single list", () => {
    expect(weightedRrf([["a", "b"], ["b", "c"]], [1.3, 1], (x) => x)[0]).toBe("b")
  })

  test("converted pages keep their own page numbers, section numbers and picture links", () => {
    const md = "<!-- page 7 -->\n\n# 7–4 **Shaft Design**\n\ntext on seven\n\n![](images/p-6-0.png)\n\n<!-- page 8 -->\n\nmore on eight\n"
    const c = chunkText(book, "h", md)
    expect(c.map((x) => [x.locator, x.clause_key])).toEqual([["p.7 §7-4", "7-4"], ["p.8 §7-4", "7-4"]])
    expect(c[0]!.images).toEqual(["images/p-6-0.png"])
    expect(c[0]!.text).not.toContain("![")
  })

  test("a section number swallowed by a drawing still reaches its heading", () => {
    const md = "<!-- page 3 -->\n\n# 16-4 Band Brakes\n\ntext\n\n<!-- Start of picture text -->\n16\u20135<br><!-- End of picture text -->\n\n# **Axial Clutches**\n\nmore text\n"
    expect(chunkText(book, "h", md).map((x) => x.clause_key)).toEqual(["16-4", "16-5"])
  })

  test("garbled equation glyphs are flagged so their numbers need a page check", () => {
    const [c] = chunkText(book, "h", "<!-- page 1 -->\n\n# Fatigue\n\nApplying the criterion gives n 5 1.63 for this shaft.")
    expect(c!.flags).toContain("equation_glyphs_suspect")
  })

  test("a hit is read together with its neighbours, and touching hits become one section", async () => {
    const { config, tools } = await synthIndex()
    const hits = await lookUp(tools, { ask: "widget seat depth", keywords: ["seat depth"] }, 3)
    expect(hits.length).toBeGreaterThan(0)
    const sections = sectionsFor(config, hits, 1)
    expect(sections.length).toBeLessThanOrEqual(hits.length)
    expect(sections.flatMap((s) => s.chunk_ids)).toContain(hits[0]!.id)
  })

  test("consulting returns cited excerpts for the questions the model asked", async () => {
    const { config, tools } = await synthIndex()
    const generator = scriptedGenerator([JSON.stringify({ questions: [{ ask: "How deep must a widget seat be?", keywords: ["seat depth"] }] })])
    const found = await consult({ config, tools, generator, subject: "widget seats" })
    expect(found.sections.length).toBeGreaterThan(0)
    expect(cite(found.sections)).toMatch(/^\[1\] .+, p\.\d/)
  })
})
