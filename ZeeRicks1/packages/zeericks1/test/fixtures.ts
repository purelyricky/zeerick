import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { defaults, type Config } from "../src/config"
import { scriptedGenerator } from "../src/generator"
import { HashEmbedder } from "../src/research/embed"
import { InMemoryStore } from "../src/research/store"
import { ResearchTools } from "../src/research/tools"
import { ingest } from "../src/research/ingest"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"

/** SYNTHETIC corpus: invented widget rules for software tests. Nothing here is engineering data. */
export const SYNTH_A = [
  "1 Scope\nSYNTHETIC FIXTURE. Invented text for software tests only.",
  "6.3 Widget seat depth\nThe seat depth of a widget shall be at least 1.5 times the widget width.\n\nFor widgets rotating above 3000 rpm the seat depth should be increased by 10 percent.",
  "Table 4-2 Widget clearance classes\nClass  Clearance mm\nA 0.05\nB 0.12\nC 0.25\n\n6.4 Gasket pocket\nThe gasket pocket shall not exceed 4 mm in depth when the gasket thickness is 3 mm.",
].join("\f")

export const SYNTH_B = [
  "2 Fit practice\nSYNTHETIC FIXTURE. Practitioners seat a widget at least 1.5 times its width deep, per the maker guide DIN-9999.",
  "9.1 Maker note\nMaker guide: keep widget seat depth at 1.5 x width minimum. Part WX-4410 needs class B clearance.",
].join("\f")

export function synthWorkspace() {
  const dir = mkdtempSync(join(tmpdir(), "zr1-"))
  mkdirSync(join(dir, "books"), { recursive: true })
  writeFileSync(join(dir, "books", "a.txt"), SYNTH_A)
  writeFileSync(join(dir, "books", "b.txt"), SYNTH_B)
  const base = { authors: ["Synthetic Author"], publisher: "Synthetic Press", date: "2026-01-01", language: "en", synthetic: true }
  writeFileSync(
    join(dir, "sources.json"),
    JSON.stringify({
      sources: [
        { ...base, doc_id: "synth-handbook-a", path: "books/a.txt", title: "Synthetic Handbook A", edition: "S1", authority: "handbook" },
        { ...base, authors: ["Another Synthetic Maker"], publisher: "Synthetic Maker Co", doc_id: "synth-maker-b", path: "books/b.txt", title: "Synthetic Maker Guide B", edition: "S1", authority: "maker" },
      ],
    }),
  )
  const config: Config = defaults(dir)
  return { dir, config, manifest: join(dir, "sources.json") }
}

const card = (rule_text: string, value: number | null, unit: string) => ({
  rule_text,
  condition: "widget seating",
  formula: null,
  limit: value === null ? null : { value, unit, relation: "min" },
  exceptions: [],
  quantities: ["widget width"],
  silent: true,
  observable: true,
  derivable_offline: true,
  topics: ["widget", "seat depth"],
})

export const synthGenerator = () =>
  scriptedGenerator((_s, user) =>
    JSON.stringify({
      rules: user.includes("seat depth of a widget")
        ? [card("The seat depth of a widget shall be at least 1.5 times the widget width.", 1.5, "x width"), card("The seat depth should be increased by 10 percent.", 99, "percent")]
        : [],
    }),
  )

export async function synthIndex() {
  const ws = synthWorkspace()
  const store = new InMemoryStore("memory", true)
  const embedder = new HashEmbedder(256)
  const report = await ingest({ config: ws.config, manifestPath: ws.manifest, store, embedder, generator: synthGenerator() })
  return { ...ws, store, embedder, report, tools: new ResearchTools(ws.config, store, embedder) }
}
