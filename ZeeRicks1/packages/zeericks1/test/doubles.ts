import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import type { Box, BoxRun } from "../src/box"
import { listFiles } from "../src/delivery/package"
import type { Deps } from "../src/deps"
import { emptyResult, type SessionRequest, type Tasker } from "../src/desk/session"
import { scriptedGenerator } from "../src/generator"
import { UnavailableJev } from "../src/jev/adapter"
import { chunkText } from "../src/research/chunk"
import { readStatus } from "../src/status"
import { loadType } from "../src/types"
import { synthIndex } from "./fixtures"

/**
 * TEST DOUBLES. Nothing here builds geometry or calls a model. The fake box writes canned files where the real
 * containers would, the scripted tasker writes an invented package, and the "standard" is invented text. Any run
 * using these is a fixture run.
 */

export const QUOTE = "The seat depth of a widget shall be at least 1.5 times the widget width and shall be increased above 3000 rpm."
const SECOND = "Practitioners seat a widget at least 1.5 times its width deep, per the maker guide DIN-9999."

/** Adds an invented design standard to the synthetic workspace, as the studio would have indexed it. */
export function addSyntheticStandard(dir: string) {
  const manifest = JSON.parse(readFileSync(join(dir, "sources.json"), "utf8"))
  const source = { doc_id: "synth-std", path: "books/std.txt", title: "SYNTH-STD-1 Widget seating", authors: ["Synthetic Board"], publisher: "Synthetic Standards", edition: "B", date: "2026", authority: "standard" as const, language: "en", synthetic: true, domain: "cad" }
  const body = `5.2 Widget seats\nSYNTHETIC FIXTURE, an invented standard.\n[REQ 7] ${QUOTE}`
  writeFileSync(join(dir, "books", "std.txt"), body)
  manifest.sources.push(source)
  writeFileSync(join(dir, "sources.json"), JSON.stringify(manifest))
  const put = (id: string, chunks: unknown) => {
    mkdirSync(join(dir, "index", "chunks", "cad"), { recursive: true })
    writeFileSync(join(dir, "index", "chunks", "cad", `${id}.json`), JSON.stringify(chunks))
  }
  put("synth-std", chunkText(source, "fixture", body))
}

export const declaration = () => ({
  idea: "A widget turning fast needs a deeper seat than the basic ratio.",
  deciding_step: "Increase the seat depth by ten percent when the widget turns faster than three thousand revolutions.",
  standard: { doc_id: "synth-std", name: "SYNTH-STD-1", revision: "B", clause: "REQ 7", quote: QUOTE },
  second_source: { doc_id: "synth-maker-b", page: 1, quote: SECOND },
  numbers: [
    { name: "ratio", value: 1.5, unit: "x width", origin: "standard", doc_id: "synth-std", quote: QUOTE },
    { name: "speed", value: 3600, unit: "rpm", origin: "brief" },
  ],
  checks: [
    { name: "fit", statement: "The part seats on the shaft with the stated fit." },
    { name: "deep", statement: "The seat is deep enough for the stated rotation." },
  ],
  mistakes: { naive_a: { summary: "basic ratio only", fails: ["deep"] }, naive_b: { summary: "interference fit", fails: ["fit"] } },
  not_used: { "hooks/setup.sh": "nothing to prepare", "hooks/teardown.sh": "the script saves the part itself", "agent/CONTEXT.md": "the prompt is enough" },
})

export type Files = Record<string, string | null>

export const PACKAGE_FILES = (): Files => ({
  "title.txt": "FIXTURE widget seat\n",
  "agent/PROMPT.md": "FIXTURE. Design the seat for the widget at 3600 rpm to SYNTH-STD-1 revision B. Data is in /app/data/task/. Write /app/part.FCStd and /app/part.py.\n",
  "environment/data/task/datasheet.txt": "Widget width 10 mm. Speed 3600 rpm.\n",
  "references/gold.py": "# correct\n",
  "references/naive_a.py": "# basic ratio only\n",
  "references/naive_b.py": "# interference fit\n",
  "references/steps.md": "## Idea\nx\n## Deciding clause\nREQ 7\n## Requirements\nfit, deep\n## Gold's margins\n0.1\n",
  "verifier/grade.py": "REQUIREMENTS = []\n",
  "verifier/report.py": "print('report')\n",
  "HANDOFF.md": "handoff\n",
  "task.json": JSON.stringify(declaration()),
  "evidence/alternate.py": "# another size\n",
  "evidence/valid_a.py": "# larger clearance\n",
  "evidence/valid_b.py": "# other clocking\n",
  "evidence/valid_c.py": "# limit position\n",
})

export function writePackage(root: string, files: Files) {
  for (const [rel, body] of Object.entries(files)) {
    if (body === null) continue
    mkdirSync(dirname(join(root, rel)), { recursive: true })
    writeFileSync(join(root, rel), body)
  }
}

export const card = (over: Record<string, unknown> = {}) => {
  const d = declaration()
  return {
    candidates: Array.from({ length: 8 }, (_, i) => ({ title: `c${i}`, chosen: i === 0, scores: { real_job: 4, silent: 3 }, evidence: "x" })),
    idea: d.idea, deciding_step: d.deciding_step, standard: d.standard, second_source: d.second_source, numbers: d.numbers,
    chain: Array.from({ length: 3 }, (_, i) => ({ step: `s${i}`, inputs: "x", rule: "r", result: "1 mm" })),
    decisions: Array.from({ length: 3 }, (_, i) => ({ decision: `d${i}`, wrong_choice: "w", source: "s", check: `c${i}` })),
    handouts: "a data sheet", grading: "seat depth on the saved part", wrong_answers: { naive_a: "basic ratio", naive_b: "interference" },
    ...over,
  }
}

export const IDEA_FILES = (over: Record<string, unknown> = {}): Files => ({ "chain.py": "print(1)\n", "card.json": JSON.stringify(card(over)), "PROMPT.md": PACKAGE_FILES()["agent/PROMPT.md"]! })

/** A tasker that writes files instead of thinking. `sessions` holds what it writes in building session 1, 2, ... */
export function scriptedTasker(sessions: Files[] = [PACKAGE_FILES()], ideas: Files[] = [], tokensPerSession = 0) {
  const seen: SessionRequest[] = []
  const ideaSessions: SessionRequest[] = []
  const tasker: Tasker = {
    kind: "scripted",
    synthetic: true,
    async run(req) {
      const spent = { ...emptyResult(), steps: 5, text: "done", tokens: { input: tokensPerSession, output: 0, reasoning: 0, cacheRead: 0 } }
      if (/^(Propose one idea|Your idea card)/.test(req.message)) {
        writePackage(join(req.taskRoot, "box", "idea"), ideas[ideaSessions.length] ?? IDEA_FILES())
        ideaSessions.push(req)
        return spent
      }
      writePackage(join(req.taskRoot, "box", "package"), sessions[seen.length] ?? sessions[0]!)
      seen.push(req)
      return spent
    },
  }
  return { tasker, seen, ideaSessions }
}

const mount = (req: BoxRun, at: string) => req.mounts.find((m) => m.box === at)?.host

/** A canned firmware hand-in: no source is real and nothing is compiled. */
export const FIRMWARE_FILES = (): Files => ({
  "title.txt": "FIXTURE counter\n",
  "agent/PROMPT.md": "FIXTURE. Print a count every second. Hand in the folder /app/mysketch/.\n",
  "environment/data/task/report.txt": "The count stops.\n",
  "references/gold.py": "# correct\n",
  "references/naive_a.py": "# counts in the wrong place\n",
  "references/steps.md": "## Idea\nx\n## Trap\nx\n## Checks\ncount\n## Bench\nnone\n",
  "verifier/report.py": "print('report')\n",
  "HANDOFF.md": "handoff\n",
  "task.json": JSON.stringify({ idea: "FIXTURE", deciding_step: "x", answer: "/app/mysketch/", numbers: [], checks: [{ name: "count", statement: "The count rises." }], mistakes: { naive_a: { summary: "a", fails: ["count"] } }, not_used: { "hooks/setup.sh": "none", "hooks/teardown.sh": "none", "agent/CONTEXT.md": "none" } }),
  "evidence/starter.py": "# starter\n",
  "evidence/transcripts/gold.txt": "gold",
  "evidence/transcripts/naive_a.txt": "naive",
  "evidence/transcripts/fake.txt": "fake",
})

/** Pretends to be a board image. `broken` names references whose build fails. */
export function fakeBoard(type: { image: string }, opts: { broken?: string[] } = {}): Box {
  let making = ""
  return {
    synthetic: true,
    digest: async () => type.image.split("@")[1],
    async run(req) {
      const done = (exitCode = 0) => ({ ok: exitCode === 0, exitCode, stdout: "", stderr: exitCode ? "error: expected ';'" : "", timedOut: false, durationMs: 5, truncated: false, runner: "fake" })
      const line = req.argv.join(" ")
      const out = mount(req, "/collect")
      if (line.includes("produce.sh")) {
        making = req.argv[2]!.replace(/\.py$/, "")
        mkdirSync(join(out!, "answer", "mysketch"), { recursive: true })
        writeFileSync(join(out!, "answer", "mysketch", "mysketch.ino"), "x")
        const handouts = mount(req, "/stage/task")
        writeFileSync(join(out!, "task-files.txt"), handouts ? listFiles(handouts).files.join(String.fromCharCode(10)) : "")
      } else if (line.includes("compile.sh")) {
        if (opts.broken?.includes(making)) return done(1)
        writeFileSync(join(out!, "hex.txt"), "/app/build/x.hex 10\n")
      } else if (line.includes("serial.sh")) {
        const file = join(mount(req, "/stage/answer")!, "serial.log")
        const text = existsSync(file) ? readFileSync(file, "utf8") : ""
        const pass = text === "gold"
        writeFileSync(join(out!, "reward.json"), JSON.stringify({ reward: pass ? 1 : 0, strict_pass: pass, counters: {}, failure_category: pass ? null : text ? "wrong_answer" : "no_submission", flags: [], info: { checks: ["count"], failed: pass ? [] : ["count"], details: {} } }))
      }
      return done()
    },
  }
}

export interface FakeBoxOptions {
  digest?: string
  /** answer name -> the checks it fails */
  fails?: Record<string, string[]>
  categories?: Record<string, string>
  /** gold.py leaves no scene or rules: the platform's grader build fails. */
  noScene?: boolean
}

/** Pretends to be the box: the reference's file name travels in the fake part, and grading looks it up. */
export function fakeBox(opts: FakeBoxOptions = {}): Box {
  const type = loadType("cad-freecad")
  const fails: Record<string, string[]> = { gold: [], naive_a: ["deep"], naive_b: ["fit"], alternate: [], valid_a: [], valid_b: [], valid_c: [], ...opts.fails }
  return {
    synthetic: true,
    digest: async () => opts.digest ?? type.image.split("@")[1],
    async run(req) {
      const done = (exitCode = 0) => ({ ok: exitCode === 0, exitCode, stdout: "", stderr: "", timedOut: false, durationMs: 5, truncated: false, runner: "fake" })
      const line = req.argv.join(" ")
      const out = mount(req, "/collect")
      if (line.includes("verifier.sh")) {
        mkdirSync(join(out!, "tests", "hidden"), { recursive: true })
        if (opts.noScene) return done(1)
      } else if (line.includes("build.sh")) {
        const name = req.argv[2]!.replace(/\.py$/, "")
        mkdirSync(join(out!, "answer"), { recursive: true })
        writeFileSync(join(out!, "answer", "part.FCStd"), name)
        writeFileSync(join(out!, "answer", "part.py"), name)
        const task = mount(req, "/stage/task")
        writeFileSync(join(out!, "task-files.txt"), task ? "datasheet.txt\n" : "")
      } else if (line.includes("fake.py")) writeFileSync(join(out!, "part.FCStd"), "faked")
      else if (line.includes("grade.sh")) {
        const answer = join(mount(req, "/stage/answer")!, "part.FCStd")
        const text = existsSync(answer) ? readFileSync(answer).toString() : undefined
        const known = text !== undefined && (text in fails || text === "faked")
        const category = text === undefined ? "no_answer_file" : !known ? "build_failed" : "wrong_answer"
        const failed = known && text !== "faked" ? fails[text]! : ["fit", "deep"]
        const reward = (2 - failed.length) / 2
        writeFileSync(join(out!, "reward.json"), JSON.stringify({ reward, strict_pass: reward === 1, counters: {}, failure_category: reward === 1 ? null : (opts.categories?.[text ?? "missing"] ?? category), flags: [], info: { checks: ["fit", "deep"], failed, details: {} } }))
      }
      return done()
    },
  }
}

export const verdict = (over: Record<string, unknown> = {}) => ({ pass: true, blocking: [], warnings: [], ...over })

/** Canned reviewer replies, picked the way the real reviewers are addressed. */
export const ideaVerdict = (over: Record<string, unknown> = {}) =>
  verdict({ causes: { a: false, b: false, c: false, d: false }, derivable: true, second_source_same_rule: true, prompt_gives_it_away: false, gradable_static: true, mistakes_realistic: true, solved_by_following_prompt: false, computed_chain: true, independent_decisions: true, ...over })

export function reviewers(over: Partial<Record<"reader" | "checker" | "attacker" | "judge" | "idea", unknown[]>> = {}) {
  const asked: string[] = []
  const ideas: number[] = []
  const used: Record<string, number> = {}
  const generator = scriptedGenerator((system) => {
    if (system.includes("the idea judge")) {
      ideas.push(ideas.length)
      return JSON.stringify(over.idea?.[ideas.length - 1] ?? ideaVerdict())
    }
    const who = system.includes("the blind reader") ? "reader" : system.includes("the domain checker") ? "checker" : system.includes("the grader attacker") ? "attacker" : system.includes("the final judge") ? "judge" : undefined
    if (!who) throw new Error(`no canned reply for system prompt: ${system.slice(0, 80)}`)
    asked.push(who)
    const n = used[who] ?? 0
    used[who] = n + 1
    const good = who === "judge" ? verdict({ causes: { a: false, b: false, c: false, d: false }, mistakes_realistic: true, derivable: true, decision: "ship", acceptance_percent: 55 }) : verdict(who === "reader" ? { idea_given_away: false } : {})
    return JSON.stringify(over[who]?.[n] ?? good)
  })
  return { generator, asked, ideas }
}

export async function doubleDeps(over: { tasker?: Tasker; box?: Box | null; generator?: Deps["generator"]; requireVerified?: boolean; noStandard?: boolean } = {}) {
  const idx = await synthIndex()
  idx.config.model_review = true
  idx.config.idea_review = false
  if (!over.noStandard) addSyntheticStandard(idx.dir)
  const box = over.box === null ? undefined : (over.box ?? fakeBox())
  const deps: Deps = {
    config: idx.config,
    tools: idx.tools,
    jev: new UnavailableJev("TYPESAFE_API_KEY not set"),
    generator: over.generator ?? reviewers().generator,
    tasker: over.tasker ?? scriptedTasker().tasker,
    model: "scripted/model",
    box: box ? () => box : undefined,
    boxIsSynthetic: true,
    status: readStatus(idx.config),
    requireVerified: over.requireVerified ?? false,
    missing: box ? {} : { box: "Docker is not reachable" },
  }
  return { deps, ...idx }
}

export const read = (p: string) => readFileSync(p, "utf8")
