import { sha256 } from "../util"
import { pointId } from "./embed"
import { VERSION_PARSER, type Chunk, type SourceEntry } from "./types"

const MAX_CHUNK = 2400

export function splitPages(text: string): { page: number | null; text: string }[] {
  if (text.includes("\f")) return text.split("\f").map((t, i) => ({ page: i + 1, text: t }))
  const marks = [...text.matchAll(/<!--\s*page\s+(\d+)\s*-->/gi)]
  if (marks.length === 0) return [{ page: null, text }]
  return marks.map((m, i) => ({ page: Number(m[1]), text: text.slice(m.index! + m[0].length, marks[i + 1]?.index ?? text.length) }))
}

/** Books print section and table numbers with typographic dashes ("7–4"); queries use whatever the keyboard has. */
const dashes = (s: string) => s.replace(/[‐-―−]/g, "-")

// A caption names the table; "Table 2-2 lists ..." is a sentence about it.
const TABLE_RE = /^\s*((?:Table|Tabelle|TB)\s+[A-Z]?\d+(?:[-.]\d+)*[A-Za-z]?)\b(?!\s+(?:lists?|shows?|gives?|presents?|contains?|is|are|and|in|of|can|may|provides?|summari[sz]es?)\b)\s*[:.-]?\s*(.*)$/i
const CLAUSE_RE = /^\s*(\d+(?:\.\d+){0,5})\.?\s+([A-Z][^\n]{2,118})$/
const MD_RE = /^#{1,6}\s+(.*)$/
const MD_NUMBER_RE = /^(\d{1,3}(?:[.-]\d{1,3}){0,5})\.?(?:\s+|$)/

export const clauseKey = (s: string) =>
  dashes(s).toLowerCase().replace(/\s+/g, " ").replace(/^(?:tabelle|tb) /, "table ").replace(/^table ([a-z]?\d+)[.-](\d+)/, "table $1-$2").trim()

const PART_RE = /\b(?:ISO|DIN|EN|ASME|ANSI|JIS|BS|SAE)[\s-]?[A-Z]?\s?\d{2,6}(?:[-:]\d+)*\b|\b[A-Z]{1,4}-?\d{3,}[A-Z0-9-]*\b/g

export function partNumbers(text: string): string[] {
  return [...new Set((text.match(PART_RE) ?? []).map((p) => p.toLowerCase().replace(/[\s-]+/g, "")))].slice(0, 20)
}

/** A heading or caption line without its markdown decoration. */
const plain = (line: string) => dashes(line.replace(/<\/?u>|\*\*|~~|(?<![A-Za-z0-9])_|_(?![A-Za-z0-9])/g, "")).trim()

interface Raw {
  section: string
  /** Clause or table number used for exact lookup. */
  key: string
  kind: "text" | "table"
  page: number | null
  lines: string[]
}

function sections(text: string): Raw[] {
  // Converted books carry markdown headings; there, a bare line starting with a number is body text, not a clause.
  const markdown = /^#{1,6}\s/m.test(text)
  const raws: Raw[] = []
  let numbered = ""
  let cur: Raw = { section: "front", key: "front", kind: "text", page: null, lines: [] }
  const flush = () => {
    if (cur.lines.join("").trim()) raws.push(cur)
  }
  for (const { page, text: pageText } of splitPages(text)) {
    // A chunk never crosses a page, so its locator is the page its numbers are printed on.
    flush()
    cur = { ...cur, page, lines: [] }
    // A section number printed beside a drawing can be read as part of it and so be separated from its heading.
    let stray = ""
    for (const line of pageText.split(/\r?\n/)) {
      const md = MD_RE.exec(line)
      const bare = md ? plain(md[1]!) : plain(line)
      const table = line.trimStart().startsWith("|") ? null : TABLE_RE.exec(bare)
      let next: Omit<Raw, "page" | "lines"> | undefined
      if (table && bare.length < 200) next = { section: table[1]!, key: table[1]!, kind: "table" }
      else if (md) {
        const number = MD_NUMBER_RE.exec(bare) ?? (stray && bare && !/^(?:figure|table|example|solution|answer)\b/i.test(bare) ? MD_NUMBER_RE.exec(stray) : null)
        if (number) {
          numbered = number[1]!
          next = { section: numbered, key: numbered, kind: "text" }
        } else if (bare) next = { section: numbered ? `${numbered} ${bare}`.slice(0, 80) : bare.slice(0, 80), key: numbered || bare.slice(0, 80), kind: "text" }
      } else if (!markdown) {
        const clause = CLAUSE_RE.exec(line)
        if (clause) next = { section: clause[1]!, key: clause[1]!, kind: "text" }
      }
      const rest = plain(line.replace(/<br\s*\/?>|<!--[^>]*-->/g, " "))
      if (rest) stray = /^\d{1,2}-\d{1,2}$/.test(rest) ? rest : ""
      if (next) {
        flush()
        cur = { ...next, page, lines: [line] }
      } else cur.lines.push(line)
    }
  }
  flush()
  return raws
}

/** Cut at blank lines; a block that is still too long (usually a big table) is cut at line ends, keeping its header rows. */
function split(body: string): string[] {
  const parts: string[] = []
  let acc = ""
  const push = (piece: string) => {
    if (acc && acc.length + piece.length > MAX_CHUNK) {
      parts.push(acc)
      acc = ""
    }
    acc += (acc ? "\n\n" : "") + piece
  }
  for (const para of body.split(/\n{2,}/)) {
    if (para.length <= MAX_CHUNK) {
      push(para)
      continue
    }
    const lines = para.split("\n")
    const header = lines[0]!.startsWith("|") && /^\|[-:| ]+\|?$/.test(lines[1] ?? "") ? lines.slice(0, 2).join("\n") : ""
    let block = ""
    for (const line of lines) {
      if (block && block.length + line.length > MAX_CHUNK) {
        push(block)
        block = header
      }
      block += (block ? "\n" : "") + line.slice(0, MAX_CHUNK)
    }
    if (block) push(block)
  }
  if (acc) parts.push(acc)
  return parts
}

const IMAGE_RE = /!\[[^\]]*\]\(([^)]+)\)/g

function clean(body: string) {
  return body
    .replace(IMAGE_RE, "")
    .replace(/<!--\s*(?:Start|End) of picture text\s*-->/g, "")
    .replace(/<br\s*\/?>/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

/** A table of contents or index page: mostly dot leaders. It matches every query and answers none. */
const isContents = (text: string) => (text.match(/(?:\. ?){5,}/g)?.length ?? 0) >= 5

function flagsFor(src: SourceEntry, kind: Raw["kind"], text: string, numeric: boolean): string[] {
  const flags: string[] = []
  const tableRows = (text.match(/^\|.*\|\s*$/gm)?.length ?? 0) >= 3
  if ((kind === "table" || tableRows) && numeric) flags.push("numeric_table_unchecked")
  if (src.ocr && numeric) flags.push("ocr_scan")
  // Characters the PDF could not decode sit where an operator or unit was printed.
  if (/�.*\d|\d.*�/.test(text)) flags.push("unreadable_glyphs")
  // Some math fonts decode "=" as 5, "+" as 1 and "−" as 2: "n 5 1.63".
  if (/(?<![\w.])_?[A-Za-z]{1,3}_? 5 -?\d/.test(text)) flags.push("equation_glyphs_suspect")
  // A letter wedged inside a number is the usual OCR confusion.
  if (/\d[OIl|]\d/.test(text.replace(/\|/g, " | "))) flags.push("ocr_suspect")
  return flags
}

export function chunkText(src: SourceEntry, contentHash: string, text: string): Chunk[] {
  const chunks: Chunk[] = []
  const seen = new Map<string, number>()
  for (const r of sections(text)) {
    const body = r.lines.join("\n")
    const images = [...body.matchAll(IMAGE_RE)].map((m) => m[1]!)
    const cleaned = clean(body)
    if (!cleaned || isContents(cleaned)) continue
    for (const p of split(cleaned)) {
      const words = p.split(/[\s|]+/).filter(Boolean)
      const digits = words.filter((w) => /\d/.test(w)).length
      const numeric = words.length > 0 && digits / words.length > 0.15
      const where = `${r.section}|${r.page}`
      const i = seen.get(where) ?? 0
      seen.set(where, i + 1)
      const locator = `${r.page === null ? "" : `p.${r.page} `}${/^\d/.test(r.section) ? `§${r.section}` : r.section}`
      chunks.push({
        // From the book, place and words only, so rechecking and rule cards survive a reconversion that left them alone.
        id: pointId(`${src.doc_id}|${r.section}|${r.page}|${i}|${sha256(p)}`),
        doc_id: src.doc_id,
        title: src.title,
        authors: src.authors,
        publisher: src.publisher,
        edition: src.edition,
        authority: src.authority,
        language: src.language,
        clause_key: clauseKey(r.key),
        section: r.section,
        kind: r.kind,
        page: r.page,
        locator,
        text: p,
        checksum: sha256(p),
        numeric,
        flags: flagsFor(src, r.kind, p, numeric),
        part_numbers: partNumbers(p),
        parser_version: VERSION_PARSER,
        content_hash: contentHash,
        synthetic: src.synthetic === true,
        ...(images.length ? { images: images.slice(0, 12) } : {}),
        ...(src.consent_ref ? { consent_ref: src.consent_ref } : {}),
      })
    }
  }
  return chunks
}
