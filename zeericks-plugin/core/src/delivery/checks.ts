import { spawnSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { paths, type Config } from "../config"
import { tokenize } from "../research/embed"
import { numbersAppearIn } from "../research/cards"
import type { Chunk, Manifest, SourceEntry } from "../research/types"
import type { ReturnForm, TaskType } from "../types"
import { readJson } from "../util"
import { isWrong, listFiles, readDeclaration, uploadFiles, wrongName, type Declaration } from "./package"

/**
 * What code can decide without running anything. A check BLOCKS only if the platform or its brief asks for it, or
 * without it the upload cannot run, or a number would be invented. Everything else is a warning that is reported and
 * never drops a case (ACCEPTANCE.md, "Rule for the harness").
 */
export interface Findings {
  blocking: string[]
  warnings: string[]
}

export interface LibraryDoc {
  source: SourceEntry
  chunks: Chunk[]
}

export type Library = (docId: string) => LibraryDoc | undefined

/** The ingested books as the studio indexed them, read from disk. */
export function localLibrary(config: Config, domains: string[]): Library {
  const manifest = readJson<Manifest>(join(config.workspace, "sources.json")) ?? { sources: [] }
  return (docId) => {
    const source = manifest.sources.find((s) => s.doc_id === docId && domains.includes(s.domain ?? config.domain))
    if (!source) return undefined
    const chunks = readJson<Chunk[]>(join(paths(config).index, "chunks", source.domain ?? config.domain, `${docId}.json`))
    return chunks ? { source, chunks } : undefined
  }
}

export const standardsIn = (config: Config, domains: string[]) => {
  const manifest = readJson<Manifest>(resolve(config.workspace, "sources.json")) ?? { sources: [] }
  return manifest.sources.filter((s) => s.authority === "standard" && domains.includes(s.domain ?? config.domain) && existsSync(resolve(dirname(join(config.workspace, "sources.json")), s.path)))
}

/** Letters and digits only. The converter's markup tags (<u>, <sup>) are not part of the printed text. */
const TOOL_WORDS = /zee[\s_-]?ricks?\d*|\bzr1(?:desk)?\b|zr1[-_]\w+|\bthe studio\b|\btasker\b|\brehears(?:e|al|ed)\b|\/app\/(?:kit|package|NOTEBOOK)|\bHANDOFF\.md\b|\btask\.json\b|\bevidence\/|\boffline harness\b|\btranscript fixtures?\b/i

const squash = (s: string) => s.replace(/<\/?[a-z][^<>]*>/gi, "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "")

/** The page(s) on which a quotation literally stands. Spacing, case, punctuation and line breaks are ignored. */
export function findQuote(doc: LibraryDoc, quote: string): Chunk | undefined {
  const want = squash(quote)
  if (want.length < 25) return undefined
  const text = doc.chunks.map((c) => squash(c.text))
  const one = text.findIndex((t) => t.includes(want))
  if (one >= 0) return doc.chunks[one]
  // A sentence may run across two stored passages.
  const two = text.findIndex((t, i) => i + 1 < text.length && (t + text[i + 1]).includes(want))
  return two >= 0 ? doc.chunks[two] : undefined
}

const PRIVATE_FILES = ["gold.py", "gold", "naive_a", "naive_b", "naive_a.py", "naive_b.py", "grade.py", "report.py", "rules.json", "reward.json", "steps.md", "task.json", "scene.fcstd"]
const wholeWord = (text: string, word: string) => new RegExp(`(^|[^A-Za-z0-9_])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^A-Za-z0-9_])`, "i").test(text)

export function publicTexts(root: string): { name: string; text: string }[] {
  return uploadFiles(root)
    .filter((f) => f === "title.txt" || f.startsWith("agent/") || (f.startsWith("environment/data/task/") && /\.(md|txt|c|h|cpp|hpp|ino|s|ld|cmake|slcp|csv|log|json|mk)$|(^|\/)Makefile$/i.test(f)))
    .map((f) => ({ name: f, text: readFileSync(join(root, f), "utf8") }))
}

const read = (root: string, rel: string) => (existsSync(join(root, rel)) ? readFileSync(join(root, rel), "utf8") : "")

export function checkPackage(x: { root: string; type: TaskType; form: ReturnForm; library: Library; ledger?: { idea: string }[] }): Findings {
  const { root, type, form } = x
  const blocking: string[] = []
  const warnings: string[] = []
  const block = (m: string) => blocking.push(m)
  const warn = (m: string) => warnings.push(m)
  const files = uploadFiles(root)
  const { declaration, problems } = readDeclaration(root)
  problems.forEach(block)
  const d = declaration

  // Every builder field: a value or file, or "not used" with a reason (DELIVERY.md).
  for (const f of form.fields) {
    const wanted = Array.isArray(f.path) ? f.path : [f.path]
    if (f.path === "form only" || f.field === "answer paths") continue
    if (f.field === "common mistakes") {
      const wrongs = files.filter(isWrong)
      if (wrongs.length < form.limits.wrong_answers_min) block(`at least ${form.limits.wrong_answers_min} wrong answers are required, found ${wrongs.length}`)
      if (form.limits.wrong_answers_max !== null && wrongs.length > form.limits.wrong_answers_max) block(`at most ${form.limits.wrong_answers_max} wrong answers are allowed`)
      for (const w of wrongs) if (!/^\s*#/.test(read(root, w))) block(`${w}: the first line must be a comment naming its one mistake`)
      continue
    }
    for (const p of wanted) {
      const present = p.endsWith("/") ? files.some((n) => n.startsWith(p)) : existsSync(join(root, p))
      if (present) {
        if (!p.endsWith("/")) {
          const text = read(root, p)
          if (!text.trim()) block(`${p} is empty`)
          if (/\bTODO\b|REPLACE_ME|lorem ipsum|NotImplementedError/.test(text)) block(`${p} still holds placeholder text`)
        }
      } else if (f.required) block(`${p} is missing (screen ${f.screen}, ${f.field})`)
      else if (!d?.not_used[p] && !d?.not_used[f.field]) block(`${p} is not present: state in task.json not_used why`)
    }
  }
  // Handouts.
  const handouts = files.filter((f) => f.startsWith("environment/data/task/")).map((f) => f.slice("environment/data/task/".length))
  for (const h of handouts) {
    const lower = h.toLowerCase()
    if (h.includes("/")) block(`handout ${h} is nested; handouts sit directly in task/`)
    if (type.forbidden_handout_extensions.some((e) => lower.endsWith(e))) block(`handout ${h}: no PDF handouts`)
    else if (!type.handout_extensions.some((e) => lower.endsWith(e))) warn(`handout ${h} is an unusual file type for this brief`)
  }
  if (handouts.some((h) => /\.(png|jpe?g)$/i.test(h)) && !handouts.some((h) => /\.(md|txt)$/i.test(h))) block("a figure handout has no text file giving its numbers")

  // Public text.
  const firmware = type.family === "firmware"
  const folder = d?.answer ?? ""
  if (firmware && d && !/^\/app\/(?!data\/|files\/|build\/)[A-Za-z0-9_-]+\/$/.test(folder)) block("task.json: answer must be the hand-in folder, for example /app/mysketch/")
  const answers = firmware ? (folder ? [folder] : []) : type.answer_paths
  const pub = publicTexts(root)
  const joined = pub.map((p) => p.text).join("\n")
  for (const p of pub) for (const w of PRIVATE_FILES) if (w.includes(".") || w.includes("_") ? wholeWord(p.text, w) : false) block(`${p.name} names the private file ${w}`)
  for (const w of ["gold", "naive"]) if (wholeWord(joined, w)) warn(`public text uses the word "${w}"`)
  if (/\bclause\b|\bsection\s+\d|\brequirement\s+\d|§/i.test(joined)) warn("public text refers to a clause, section or requirement number; check it is not the deciding one")
  const briefText = [read(root, "agent/PROMPT.md"), read(root, "agent/CONTEXT.md")].join("\n")
  for (const p of answers) if (!briefText.includes(p.replace(/\/$/, ""))) block(`the prompt or context does not ask for ${p}`)
  const named = [...new Set(briefText.match(/\/app\/[A-Za-z0-9_./-]*[A-Za-z0-9_/]/g) ?? [])]
  for (const p of named) {
    if (answers.some((a) => p === a.replace(/\/$/, "") || (a.endsWith("/") && p.startsWith(a)))) continue
    const handout = /^\/app\/(?:data\/task|files)\/?(.*)$/.exec(p)
    if (handout && (!handout[1] || handouts.includes(handout[1]))) continue
    if (p === "/app" || p === "/app/") continue
    block(`the prompt names ${p}, which is neither a handout in the container nor an answer path`)
  }

  screenCode(root, files.filter((f) => f.endsWith(".py"))).forEach(block)
  // Nothing that is uploaded may speak of the tool that wrote it.
  for (const f of files) {
    const hit = TOOL_WORDS.exec(readFileSync(join(root, f), "latin1"))
    if (hit) block(`${f} mentions "${hit[0]}"; nothing submitted may refer to the authoring tool, remove it`)
  }
  // Grader code never runs what the solver wrote.
  for (const f of files.filter((f) => f.startsWith("verifier/") && f.endsWith(".py"))) {
    const code = read(root, f)
    if (/\b(?:eval|exec)\s*\(/.test(code)) block(`${f} uses eval or exec; the grader never executes anything from the answer`)
    if (/part\.py/.test(code)) warn(`${f} mentions part.py; it is a second answer and must not be run or graded`)
    if (/\.Label\b|len\(\s*\w+\.(?:Faces|Edges|Vertexes)\s*\)|\bgold\b|\breference\b/i.test(code)) warn(`${f} mentions labels, face or edge counts, gold or a reference; check no valid design is failed for differing from yours`)
  }

  // steps.md: the four parts, and check names that match.
  const steps = read(root, "references/steps.md")
  if (steps) for (const part of firmware ? ["Idea", "Trap", "Checks", "Bench"] : ["Idea", "Deciding clause", "Requirements", "Gold"]) if (!new RegExp(`^#+\\s*${part}`, "im").test(steps)) block(`references/steps.md has no "${part}" part`)
  if (firmware) {
    // The board is erased between runs; these would survive it.
    for (const f of files.filter((f) => f.startsWith("references/") || f.startsWith("environment/data/task/")))
      if (/\b(?:HAL_FLASH_OB_\w+|HAL_FLASHEx_OBProgram|OPTKEYR|FLASH_OPT\w*_PRG|OB_RDP_\w+|Cy_EFUSE_Write\w*|Cy_Flash_SetProtection)\b/.test(read(root, f)))
        block(`${f} touches option bytes, protection or fuses, which survive a mass erase`)
    for (const n of d?.numbers ?? []) if (n.origin === "document" && !n.source) block(`${n.name}: a document number needs its source`)
    if ((d?.numbers ?? []).some((n) => n.origin === "document")) warn("numbers from vendor documents were not verified by the studio; check each source")
  }
  if (d) {
    if (d.checks.length > form.limits.steps_max) block(`${d.checks.length} checks; the platform takes at most ${form.limits.steps_max} steps`)
    for (const c of d.checks) if (steps && !wholeWord(steps, c.name)) block(`references/steps.md never mentions the check ${c.name}`)
    const names = new Set(d.checks.map((c) => c.name))
    for (const [m, v] of Object.entries(d.mistakes)) for (const f of v.fails) if (!names.has(f)) block(`task.json: ${m} fails "${f}", which is not a check`)
    const wrongs = files.filter(isWrong).map(wrongName)
    for (const w of wrongs) if (!d.mistakes[w]) block(`task.json has no mistakes.${w}`)
    checkSources(d, x.library, pub, briefText, type, block, warn)
    if (x.ledger?.some((e) => squash(e.idea) === squash(d.idea))) warn("this idea is already in the ledger of past tasks")
  }
  checkIdeas(root, warn)
  const links = listFiles(root).links
  for (const l of links) block(`${l} is a symbolic link`)
  return { blocking: [...new Set(blocking)], warnings: [...new Set(warnings)] }
}

/**
 * The static code screen. The code only ever runs in the offline box, so this is about what would break or be unfair
 * there: it must parse, and nothing in it may reach for the network. Parsing never executes the file.
 */
export function screenCode(root: string, files: string[]): string[] {
  if (!files.length) return []
  const parse = "import ast,sys\nfor n in sys.argv[2:]:\n    try:\n        ast.parse(open(sys.argv[1] + '/' + n, encoding='utf-8').read(), n)\n    except (SyntaxError, ValueError) as e:\n        print(n + ': syntax error: ' + str(e))\n"
  const r = spawnSync("python", ["-I", "-c", parse, root, ...files], { encoding: "utf8" })
  const problems = r.error || r.status !== 0 ? [`cannot run python to syntax-check (${r.error?.message ?? r.stderr.trim().slice(-300)})`] : []
  problems.push(...(r.stdout ?? "").split("\n").map((l) => l.trim()).filter(Boolean))
  for (const f of files)
    if (/^\s*(?:import|from)\s+(?:socket|requests|urllib|http|ftplib|smtplib|ctypes|webbrowser)\b/m.test(readFileSync(join(root, f), "utf8")))
      problems.push(`${f}: imports a network or native-escape module; the box is offline`)
  return problems
}

const windows = (tokens: string[], n: number) => Array.from({ length: Math.max(0, tokens.length - n + 1) }, (_, i) => tokens.slice(i, i + n).join(" "))

function checkSources(d: Declaration, library: Library, pub: { name: string; text: string }[], briefText: string, type: TaskType, block: (m: string) => void, warn: (m: string) => void) {
  const joined = pub.map((p) => p.text).join("\n")
  const stepWindows = new Set(windows(tokenize(d.deciding_step), 6))
  if (windows(tokenize(joined), 6).some((w) => stepWindows.has(w))) warn("public text repeats six consecutive words of the deciding step")

  for (const n of d.numbers.filter((n) => n.origin !== "standard"))
    if (!numbersAppearIn([n.value], joined)) block(`${n.name} = ${n.value} is declared as ${n.origin} data but no public text states it`)

  if (!type.requires_standard) return
  const s = d.standard
  if (!s?.doc_id || !s.name || !s.revision || !s.clause || !s.quote) return block("task.json: standard needs doc_id, name, revision, clause and an explicit quotation of the deciding requirement")
  const doc = library(s.doc_id)
  if (!doc) return block(`the standard ${s.doc_id} is not in the library; the operator must add it with zeericks1 setup`)
  if (doc.source.authority !== "standard") return block(`${s.doc_id} is a ${doc.source.authority}, not a standard; the deciding fact must come from a design standard`)
  if (squash(doc.source.edition) !== squash(s.revision)) block(`the library holds revision ${doc.source.edition} of ${s.doc_id}, task.json says ${s.revision}`)
  if (!squash(doc.source.title).includes(squash(s.name))) block(`"${s.name}" is not the name the library gives ${s.doc_id} ("${doc.source.title}")`)
  const found = findQuote(doc, s.quote)
  if (!found) block("the quotation of the deciding requirement is not in the standard (quote it literally, at least a full clause)")
  else if (!squash(doc.chunks.map((c) => c.text).join(" ")).includes(squash(s.clause))) block(`clause ${s.clause} does not appear in the standard`)

  for (const n of d.numbers.filter((n) => n.origin === "standard")) {
    if (n.doc_id !== s.doc_id) block(`${n.name} is a standard number but cites ${n.doc_id ?? "nothing"}, not ${s.doc_id}`)
    else if (!n.quote || !findQuote(doc, n.quote)) block(`${n.name}: its quotation is not in ${s.doc_id}`)
    else if (!numbersAppearIn([n.value], n.quote)) block(`${n.name} = ${n.value} does not appear in its own quotation; it cannot be guessed`)
  }

  // The brief names the standard and revision, never the requirement number.
  if (!squash(briefText).includes(squash(s.name))) block(`the prompt does not name the standard ${s.name}`)
  if (!squash(s.name).includes(squash(s.revision)) && !squash(briefText).includes(squash(s.revision))) block(`the prompt does not give the revision ${s.revision}`)
  const clause = s.clause.replace(/^(section|clause|requirement|§)\s*/i, "").trim()
  if (/\d/.test(clause) && /[.\s\-A-Za-z]/.test(clause) && wholeWord(joined, clause)) block(`public text contains the deciding clause number ${clause}`)

  // A second, independent source: the same rule applied by someone else. Whether it is the same rule is judged by review.
  const second = d.second_source
  if (!second?.doc_id || !second.quote) return block("task.json: second_source needs doc_id, page and a quotation showing engineers apply the rule")
  const other = library(second.doc_id)
  if (!other) return block(`second source ${second.doc_id} is not in the library`)
  if (second.doc_id === s.doc_id) return block("the second source is the standard itself")
  if (!findQuote(other, second.quote)) block(`the second source quotation is not in ${second.doc_id}`)
}

/** What the tasker shows before it may build: the idea, its sources, how it is graded, and the prompt as drafted. */
export interface IdeaCard {
  candidates: { title?: string; chosen?: boolean; scores?: Record<string, number>; evidence?: string }[]
  idea: string
  deciding_step: string
  /** The dependent calculations from the given facts to the graded geometry, in order. */
  chain?: { step?: string; inputs?: string; rule?: string; result?: string }[]
  /** Independent places where a strong solver can choose wrongly. */
  decisions?: { decision?: string; wrong_choice?: string; source?: string; check?: string }[]
  standard?: Declaration["standard"]
  second_source?: Declaration["second_source"]
  numbers: Declaration["numbers"]
  handouts: string
  grading: string
  wrong_answers: Record<string, string>
}

/** The free checks on a card. Everything here blocks: a card that fails costs far less than a task built on it. */
export function checkCard(root: string, type: TaskType, library: Library): { card?: IdeaCard; prompt: string; calculation?: string; problems: string[] } {
  const file = join(root, "card.json")
  const prompt = existsSync(join(root, "PROMPT.md")) ? readFileSync(join(root, "PROMPT.md"), "utf8") : ""
  if (!existsSync(file)) return { prompt, problems: ["/app/idea/card.json is missing"] }
  let card: IdeaCard
  try {
    card = JSON.parse(readFileSync(file, "utf8")) as IdeaCard
  } catch (e) {
    return { prompt, problems: [`card.json is not valid JSON: ${(e as Error).message}`] }
  }
  const problems: string[] = []
  const block = (m: string) => problems.push(m)
  if (!prompt.trim()) block("/app/idea/PROMPT.md (the draft prompt) is missing")
  for (const k of ["idea", "deciding_step", "handouts", "grading"] as const) if (typeof card[k] !== "string" || !card[k].trim()) block(`card.json: ${k} is empty`)
  if (!card.wrong_answers?.naive_a || !card.wrong_answers?.naive_b) block("card.json: wrong_answers needs naive_a and naive_b")
  if (!Array.isArray(card.candidates) || card.candidates.length < 8) block("card.json: score at least eight candidates")
  const chosen = card.candidates?.find?.((c) => c.chosen)
  if (!chosen || !Object.keys(chosen.scores ?? {}).length) block("card.json: mark the chosen candidate and give its scores")
  else if (Object.values(chosen.scores!).some((v) => v < 3)) block("card.json: the chosen candidate scores under 3 on a line; drop it")
  for (const p of type.answer_paths) if (!prompt.includes(p)) block(`the draft prompt does not ask for ${p}`)
  const chain = Array.isArray(card.chain) ? card.chain.filter((c) => c?.step?.trim() && c.inputs?.trim() && c.rule?.trim() && c.result?.trim()) : []
  if (type.requires_standard && chain.length < 3) block("card.json: chain needs at least three dependent calculation steps, each with step, inputs, rule and result")
  const decisions = Array.isArray(card.decisions) ? card.decisions.filter((d) => d?.decision?.trim() && d.wrong_choice?.trim() && d.source?.trim() && d.check?.trim()) : []
  if (type.requires_standard && new Set(decisions.map((d) => d.check)).size < 3) block("card.json: decisions needs at least three independent judgement calls, each with decision, wrong_choice, source and its own check")
  const script = join(root, "chain.py")
  const calculation = existsSync(script) ? readFileSync(script, "utf8") : undefined
  if (type.requires_standard && !calculation?.trim()) block("/app/idea/chain.py (the script that computes the chain, which you have run) is missing")
  if (!problems.length) {
    // Handout numbers are not checked yet: the handouts do not exist.
    const d = { ...card, numbers: (card.numbers ?? []).filter((n) => n.origin === "standard") } as unknown as Declaration
    checkSources(d, library, [{ name: "PROMPT.md", text: prompt }], prompt, type, block, () => {})
  }
  return { card, prompt, calculation, problems }
}

/** AUTHORING-QUALITY.md: at least eight scored candidates, none under 3 on a line for the one built. The studio's own bar. */
function checkIdeas(root: string, warn: (m: string) => void) {
  const file = join(root, "evidence", "ideas.json")
  if (!existsSync(file)) return warn("evidence/ideas.json is missing: no record of the idea tournament")
  let ideas: { title?: string; chosen?: boolean; scores?: Record<string, number> }[]
  try {
    const j = JSON.parse(readFileSync(file, "utf8"))
    ideas = Array.isArray(j) ? j : j.candidates
    if (!Array.isArray(ideas)) throw new Error("no list")
  } catch {
    return warn("evidence/ideas.json is not a list of candidates")
  }
  if (ideas.length < 8) warn(`only ${ideas.length} candidate ideas were scored; the bar is eight`)
  const chosen = ideas.find((i) => i.chosen)
  if (!chosen) return warn("evidence/ideas.json does not mark the chosen idea")
  const low = Object.entries(chosen.scores ?? {}).filter(([, v]) => v < 3)
  if (!Object.keys(chosen.scores ?? {}).length || low.length) warn(`the chosen idea has no scores or scores under 3: ${low.map(([k]) => k).join(", ")}`)
}
