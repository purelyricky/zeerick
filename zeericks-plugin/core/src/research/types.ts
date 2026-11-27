export type Authority = "standard" | "handbook" | "maker" | "textbook" | "public"

/** One source file in the corpus manifest (research.md, "Ingest"). */
export interface SourceEntry {
  doc_id: string
  /** Path relative to the manifest file. */
  path: string
  title: string
  authors: string[]
  publisher: string
  edition: string
  date: string
  authority: Authority
  language: string
  /** Optional content hash. If set, ingest refuses a file that does not match. */
  content_hash?: string
  /** Operator's own record. ZeeRicks1 never verifies or gates on it (DEFERRED.md decision 1). */
  consent_ref?: string
  /** Which kind of work the book serves ("cad", later "arduino", ...). Defaults to the workspace's domain. */
  domain?: string
  /** True for scanned books: their numbers always need a page check. */
  ocr?: boolean
  /** Mis-encoded strings in this PDF and what the page really prints. */
  glyphs?: Record<string, string>
  /** Label for tiny test corpora. Synthetic sources can never ground a package. */
  synthetic?: boolean
}

export interface Manifest {
  sources: SourceEntry[]
}

export interface Chunk {
  id: string
  doc_id: string
  title: string
  authors: string[]
  publisher: string
  edition: string
  authority: Authority
  language: string
  /** Normalised clause or table key for exact lookup, for example "6.3.2" or "table 4-2". */
  clause_key: string
  section: string
  kind: "text" | "table"
  page: number | null
  locator: string
  text: string
  checksum: string
  numeric: boolean
  flags: string[]
  part_numbers: string[]
  parser_version: string
  content_hash: string
  synthetic: boolean
  /** Figures on the same page, relative to the book's converted folder. */
  images?: string[]
  consent_ref?: string
}

export interface RuleCard {
  id: string
  /** The source's own words, in the source's language. */
  rule_text: string
  /** The rule in English, when the source is not. */
  english?: string
  condition: string
  formula?: string
  limit?: { value: number | null; unit: string; relation: "min" | "max" | "equals" | "range" | "table" }
  exceptions: string[]
  quantities: string[]
  source_id: string
  edition: string
  locator: string
  chunk_id: string
  /** "check" means a number or the OCR was uncertain. Such a card cannot ground a scored limit until verified. */
  confidence: "high" | "check"
  needs_page_check: boolean
  /** Judgements the extractor made, re-checked in stage 2. */
  silent: boolean
  observable: boolean
  derivable_offline: boolean
  topics: string[]
  synthetic: boolean
}

export interface Evidence {
  found: true
  chunk_id: string
  text: string
  source: { doc_id: string; title: string; authors: string[]; publisher: string; authority: Authority }
  edition: string
  locator: string
  page: number | null
  checksum: string
  flags: string[]
  /** True once the operator ran `research check` for this chunk. */
  checked: boolean
  synthetic: boolean
}

export type Filter = Partial<Record<"id" | "doc_id" | "edition" | "authority" | "language" | "kind" | "clause_key" | "part_numbers" | "source_id" | "needs_page_check" | "confidence", string | string[] | boolean>>

export const VERSION_PARSER = "zr1-parse/1"
