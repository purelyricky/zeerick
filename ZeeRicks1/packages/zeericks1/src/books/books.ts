import { spawn } from "node:child_process"
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs"
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path"
import { fileURLToPath } from "node:url"
import { paths, type Config } from "../config"
import type { Manifest, SourceEntry } from "../research/types"
import { readJson, writeJson } from "../util"

/** Pinned so a rerun converts the same way. */
export const CONVERTER_PACKAGE = "pymupdf4llm==2.2"
const SCRIPT = fileURLToPath(new URL("./convert.py", import.meta.url))

export const domainOf = (config: Config, src: Pick<SourceEntry, "domain">) => src.domain ?? config.domain

export const bookDir = (config: Config, src: Pick<SourceEntry, "doc_id" | "domain">) => join(paths(config).corpus, domainOf(config, src), src.doc_id)

export const readManifestFile = (file: string): Manifest => readJson<Manifest>(file) ?? { sources: [] }

export function selectSources(config: Config, manifest: Manifest, opts: { domain?: string; only?: string[] }) {
  return manifest.sources.filter(
    (s) => (!opts.domain || domainOf(config, s) === opts.domain) && (!opts.only || opts.only.includes(s.doc_id)),
  )
}

export interface ConvertResult {
  doc_id: string
  ok: boolean
  detail: string
}

export type RunConverter = (args: string[], onLine: (line: string) => void) => Promise<{ code: number | null; error: string }>

const uvConverter: RunConverter = (args, onLine) =>
  new Promise((done) => {
    const child = spawn("uv", ["run", "--quiet", "--with", CONVERTER_PACKAGE, "python", "-I", SCRIPT, ...args], {
      windowsHide: true,
      env: { ...process.env, PYTHONUTF8: "1" },
    })
    let error = ""
    child.stdout.on("data", (d) => String(d).split(/\r?\n/).filter(Boolean).forEach(onLine))
    child.stderr.on("data", (d) => (error = (error + String(d)).slice(-2000)))
    child.on("error", (e) => done({ code: null, error: `uv could not start: ${e.message}. Install uv (https://docs.astral.sh/uv/)` }))
    child.on("close", (code) => done({ code, error }))
  })

/** PDF to markdown plus images, a few books at a time. Text and markdown sources need no conversion. */
export async function convertBooks(opts: {
  config: Config
  manifestPath: string
  domain?: string
  only?: string[]
  parallel?: number
  log: (line: string) => void
  run?: RunConverter
}): Promise<ConvertResult[]> {
  const { config, log } = opts
  const run = opts.run ?? uvConverter
  const queue = selectSources(config, readManifestFile(opts.manifestPath), opts).filter((s) => extname(s.path).toLowerCase() === ".pdf")
  const results: ConvertResult[] = []

  const one = async (src: SourceEntry) => {
    const pdf = resolve(dirname(opts.manifestPath), src.path)
    if (!existsSync(pdf)) return results.push({ doc_id: src.doc_id, ok: false, detail: `no file at ${pdf}` })
    const out = bookDir(config, src)
    mkdirSync(out, { recursive: true })
    const args = ["--pdf", pdf, "--out", out]
    if (src.glyphs && Object.keys(src.glyphs).length) {
      const map = join(out, "glyphs.json")
      writeFileSync(map, JSON.stringify(src.glyphs))
      args.push("--glyphs", map)
    }
    log(`${src.doc_id}: converting`)
    const r = await run(args, (line) => log(`${src.doc_id}: ${line}`))
    const ok = r.code === 0 && existsSync(join(out, "book.md"))
    results.push({ doc_id: src.doc_id, ok, detail: ok ? join(out, "book.md") : r.error.trim() || `exit ${r.code}` })
  }

  const workers = Array.from({ length: Math.min(opts.parallel ?? 4, queue.length) }, async () => {
    for (let src = queue.shift(); src; src = queue.shift()) await one(src)
  })
  await Promise.all(workers)
  return results
}

const slug = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "") || "book"

/** Add every book in a folder that the manifest does not list yet. Unknown details are left for the operator. */
export function addBooks(opts: { config: Config; manifestPath: string; from: string; domain?: string }) {
  const manifest = readManifestFile(opts.manifestPath)
  const base = dirname(resolve(opts.manifestPath))
  const known = new Set(manifest.sources.map((s) => resolve(base, s.path).toLowerCase()))
  const ids = new Set(manifest.sources.map((s) => s.doc_id))
  const from = resolve(opts.from)
  if (!existsSync(from)) throw new Error(`no file or folder at ${from}`)
  const isBook = (f: string) => [".pdf", ".md", ".txt"].includes(extname(f).toLowerCase())
  const files = isBook(from) ? [from] : readdirSync(from).filter(isBook).map((f) => join(from, f))
  const added: SourceEntry[] = []
  for (const file of files) {
    if (known.has(file.toLowerCase())) continue
    const name = basename(file, extname(file))
    let id = slug(name)
    for (let n = 2; ids.has(id); n++) id = `${slug(name)}-${n}`
    ids.add(id)
    const entry: SourceEntry = {
      doc_id: id,
      path: relative(base, file).split(sep).join("/"),
      title: name,
      authors: ["unknown"],
      publisher: "unknown",
      edition: "unknown",
      date: "unknown",
      authority: "textbook",
      language: "en",
      domain: opts.domain ?? opts.config.domain,
    }
    manifest.sources.push(entry)
    added.push(entry)
  }
  if (added.length) writeJson(opts.manifestPath, manifest)
  return { added, total: manifest.sources.length }
}

export function listBooks(config: Config, manifestPath: string) {
  return readManifestFile(manifestPath).sources.map((s) => {
    const dir = bookDir(config, s)
    const info = readJson<{ pages: number; images: number }>(join(dir, "convert.json"))
    const indexed = readJson<{ chunks: number }>(join(dir, "indexed.json"))
    return {
      doc_id: s.doc_id,
      domain: domainOf(config, s),
      edition: s.edition,
      language: s.language,
      converted: info ? `${info.pages} pages, ${info.images} images` : extname(s.path).toLowerCase() === ".pdf" ? "not yet" : "text source",
      indexed: indexed ? `${indexed.chunks} chunks` : "not yet",
    }
  })
}
