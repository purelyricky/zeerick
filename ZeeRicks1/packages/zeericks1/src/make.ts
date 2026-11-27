import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { digestProblem, smokeTest } from "./box"
import { paths, smokeRecord, type Config } from "./config"
import { usesDoubles, type Deps } from "./deps"
import { checkCard, checkPackage, localLibrary, standardsIn } from "./delivery/checks"
import { exportPackage } from "./delivery/export"
import { cleanUp, newTaskId } from "./housekeeping"
import { listFiles, readDeclaration } from "./delivery/package"
import { rehearse, type Rehearsal } from "./delivery/rehearsal"
import { independentReviews, judgeIdea, rootFaults, type Review } from "./delivery/review"
import { ledger } from "./desk/server"
import { totalTokens, type SessionResult } from "./desk/session"
import { appModel } from "./generator"
import { readManifestFile, domainOf } from "./books/books"
import { Task } from "./task"
import { loadType, returnForm, typeDir, type TaskType } from "./types"
import { Blocked, readJson } from "./util"

export type MakeOutcome =
  | { kind: "exported"; id: string; dir: string; fixture: boolean; estimate?: number; calls: number }
  | { kind: "blocked"; id?: string; message: string; missing: string[] }
  | { kind: "stopped"; id: string; message: string }

export interface MakeOptions {
  deps: Deps
  type?: string
  topic?: string
  /** The operator states the platform brief is unchanged since the studio's copy. */
  briefConfirmed?: boolean
  /** Continue an existing work/<id>. The operator asked, so it gets a fresh budget. */
  resume?: string
  /** Comments to repair before anything else (platform feedback pasted by the team). */
  comments?: string[]
  log?: (line: string) => void
}

/** Accepted examples on the platform. Never reuse them or close variants. */
export const BUILT_IN_EXCLUDED = [
  "a rotary O-ring seal not stretched onto a shaft",
  "seal cross-section limited by surface speed",
  "locking elements in series losing capacity",
  "a compression spring that buckles at full lift needing a guide",
]

export const excludedList = (config: Config): string[] => [...BUILT_IN_EXCLUDED, ...(readJson<string[]>(paths(config).excluded) ?? [])]

/** Everything `make` needs, all reported at once and before a single model call (DELIVERY.md, "Prerequisites"). */
export async function prerequisites(deps: Deps, type: TaskType): Promise<string[]> {
  const { config } = deps
  const missing: string[] = []
  if (deps.missing.box) missing.push(`docker: ${deps.missing.box}`)
  else {
    const digest = await digestProblem(type, deps.box!(type))
    if (digest) missing.push(digest)
    else if (type.family === "firmware") {
      const smoke = await smokeTest(type, deps.box!(type), smokeRecord(deps.config))
      if (!smoke.ok) missing.push(`${type.id}: smoke test ${type.smoke} failed (exit ${smoke.run?.exitCode})`)
    }
  }
  if (deps.requireVerified) {
    const smoke = deps.status.freecad
    const want = type.image.split("@")[1]!
    if (type.family === "cad" && !(smoke.state === "verified" && smoke.detail?.includes(want)))
      missing.push(`smoke test not passed on the platform's image (freecad: ${smoke.state}); run: zeericks1 setup`)
    if (type.requires_standard && deps.status.research.state !== "verified")
      missing.push(`library not verified (research: ${deps.status.research.state}: ${deps.status.research.detail ?? ""}); run: zeericks1 setup`)
    for (const [tool, why] of Object.entries(deps.hostTools ?? {})) if (why) missing.push(`${tool}: ${why}`)
  }
  if (type.requires_standard && deps.missing.research) missing.push(`library: ${deps.missing.research}`)
  if (deps.missing.generator) missing.push(`model: ${deps.missing.generator}`)
  if (type.requires_standard && !standardsIn(config, type.domains).length)
    missing.push("no design standard in the library; run: zeericks1 setup (it fetches the public ones)")
  return missing
}

export function layOutDesk(deps: Deps, task: Task, type: TaskType) {
  const box = task.path("box")
  for (const d of ["brief", "kit", "idea", "package"]) mkdirSync(join(box, d), { recursive: true })
  const dir = typeDir(type.id)
  for (const f of ["brief.md", "box.md", "return-form.json"]) cpSync(join(dir, f), join(box, "brief", f))
  cpSync(join(dir, "kit"), join(box, "kit"), { recursive: true })
  if (type.family === "firmware") cpSync(join(dir, "..", "_shared", "firmware.md"), join(box, "brief", "firmware.md"))
  if (deps.config.model_review || deps.config.idea_review) cpSync(join(dir, "..", "_shared", "idea-card.md"), join(box, "brief", "idea-card.md"))
  cpSync(join(dir, "..", "_shared", "guide.md"), join(box, "brief", "guide.md"))
  const lessons = join(deps.config.workspace, "lessons", `${type.id}.md`)
  if (existsSync(lessons)) cpSync(lessons, join(box, "brief", "lessons.md"))
  if (!existsSync(join(box, "NOTEBOOK.md"))) writeFileSync(join(box, "NOTEBOOK.md"), "# Notebook\n")
}

const books = (deps: Deps, type: TaskType) =>
  readManifestFile(join(deps.config.workspace, "sources.json"))
    .sources.filter((s) => type.domains.includes(domainOf(deps.config, s)))
    .map((s) => `- ${s.doc_id}: ${s.title}, edition ${s.edition} (${s.authority}, ${s.language})`)
    .join("\n") || "- none for this board: use the headers and examples in the box, and vendor pages on the web (record URL and quote)"

const taken = (deps: Deps, task: Task) => {
  const used = ledger(deps.config, task.state.id)
  return [
    "Excluded ideas (do not reuse or closely vary):",
    ...excludedList(deps.config).map((e) => `- ${e}`),
    ...(used.length ? ["", "Already tried here, built or rejected (do not repeat or vary):", ...used.map((u) => `- ${u.idea}`)] : []),
  ]
}

export function ideaMessage(deps: Deps, task: Task, type: TaskType, steps: number): string {
  const mine = task.state.rejected
  const before = earlierRefusals(deps, task, type)
  return [
    `Propose one idea for a ${type.title} task.${task.state.topic ? ` Topic: ${task.state.topic}.` : " The topic is yours to choose."} Do NOT build the task yet.`,
    `You have ${steps} steps. Finish by writing /app/idea/card.json and /app/idea/PROMPT.md. Write both by step ${steps - 2} at the latest.`,
    ...(type.family === "cad"
      ? [
          "The idea must be a chain of at least three calculations, each feeding the next, from the given service facts through the standard to the graded geometry. A single design rule, however obscure, is solved first time by strong models.",
          "Read /app/NOTEBOOK.md before searching: do not look up again what it already records. Note each passage you rely on there (doc id, page, what it supports).",
          "Before writing the card, compute the chain in /app/idea/chain.py, run it with python3 and use its printed numbers. Check signs, directions and worst cases there.",
          "Your last step: answer each question under 'What the judge refuses' in idea-card.md against your own draft, and mend what fails.",
        ]
      : []),
    ...(before.length ? ["", "Refusals of earlier tasks. Do not repeat these mistakes:", ...before.map((w) => `- ${w}`)] : []),
    "Read /app/brief/idea-card.md for the card's form. Start with /app/brief/ (brief.md, box.md, guide.md, and lessons.md if present).",
    "",
    "Books and standards in the library (the deciding fact must come from one marked standard):",
    books(deps, type),
    "",
    ...taken(deps, task),
    ...(mine.length ? ["", "Your earlier ideas for this task were refused. Learn why, and choose something different:", ...mine.map((r) => `- ${r.idea} -> ${r.why.join("; ")}`)] : []),
  ].join("\n")
}

export function buildMessage(deps: Deps, task: Task, type: TaskType, steps: number): string {
  return [
    `Build the ${type.title} task for the accepted idea in /app/idea/card.json. The prompt in /app/idea/PROMPT.md passed review: keep what it reveals and withholds.`,
    "The grader derives its limits from the card's calculation chain. Make a wrong design for a mistake at each step you can, and have each fail for its own reason.",
    `You have ${steps} steps. Run rehearse early enough to fix what it finds: no later than step ${Math.max(1, steps - 8)}.`,
    "Read /app/NOTEBOOK.md, /app/brief/ and /app/kit/ first.",
    "",
    "Books and standards in the library:",
    books(deps, type),
  ].join("\n")
}

/** What earlier tasks of this type were refused for, so the same mistake is not paid for twice. */
export function earlierRefusals(deps: Deps, task: Task, type: TaskType, most = 8): string[] {
  const work = paths(deps.config).work
  if (!existsSync(work)) return []
  const seen = readdirSync(work)
    .filter((id) => id !== task.state.id)
    .sort((a, b) => b.slice(-13).localeCompare(a.slice(-13)))
    .flatMap((id) => {
      const state = readJson<{ type?: string; rejected?: { why: string[] }[] }>(join(work, id, "state.json"))
      return state?.type === type.id ? (state.rejected ?? []).flatMap((r) => r.why) : []
    })
  return [...new Set(seen.map((w) => w.slice(0, 220)))].slice(0, most)
}

export const reviseMessage = (reasons: string[], steps: number) =>
  [
    "Your idea card was refused, but its core holds. Keep the idea and mend it: do not choose another and do not search for new topics.",
    `You have ${steps} steps. Fix exactly these in /app/idea (card.json, PROMPT.md, chain.py), rerun chain.py, then stop:`,
    ...reasons.map((r) => `- ${r.slice(0, 600)}`),
  ].join("\n")

/** Without the model gate there is one building session: the tasker picks its idea and makes the whole task. */
export function makeMessage(deps: Deps, task: Task, type: TaskType, steps: number): string {
  return [
    `Make one ${type.title} task.${task.state.topic ? ` Topic: ${task.state.topic}.` : " The topic is yours to choose."}`,
    `You have ${steps} steps. Choose a sound idea within the first ${Math.max(5, Math.round(steps / 5))} steps, then build. Run rehearse no later than step ${Math.max(1, steps - 12)} and keep fixing until it passes.`,
    "Start with /app/brief/ (every file there) and /app/kit/. Keep /app/NOTEBOOK.md.",
    "Nobody will give you anything else and nobody filters your work before the team spends money testing it. Do your best work, as an engineer signing it off:",
    "- compare at least eight ideas before choosing; take one a real engineer is handed, that a strong solver would plausibly get wrong the first time, with one deciding step you can source;",
    type.family === "firmware"
      ? "- the prompt reads like a work request, states every graded number with units, and never gives the deciding step away;"
      : "- the prompt reads like a work request and states the facts the solver cannot know (loads, sizes, interfaces, service conditions, with units). It never states the deciding step, nor a limit, position or value that follows from it: the solver derives those;",
    "- test your own idea: if doing literally what the prompt says passes the checks, the task is too easy; a strong solver must have to decide something and compute something;",
    "- the handouts or starter must be enough to solve it, and nothing in them may be wrong: check every number against the document it comes from;",
    "- the grader accepts every valid answer and cannot be fooled; then reread everything as a stranger and fix what is unclear.",
    type.family === "cad" ? "Choose a requirement visible in one saved static part: not motion, friction, preload, material or process." : "",
    "",
    "Books and standards in the library:",
    books(deps, type),
    "",
    ...taken(deps, task),
  ].join("\n")
}

export const repairMessage = (findings: string[], steps: number) =>
  [
    `You are continuing your task. Your package is in /app/package and your notes in /app/NOTEBOOK.md. Read the notebook and the files you need. You have ${steps} steps; run rehearse with at least five left.`,
    "The reviewer returned these review comments. For each: fix it, or show with a run why it is wrong. Do not relax a check to get past it. Then run rehearse until it passes.",
    "",
    ...findings.map((f, i) => `${i + 1}. ${f}`),
  ].join("\n")

export const tokensUsed = (task: Task) => totalTokens(task.state.tokens) + task.state.review_tokens

/** One agent session, with what is left of the budget. */
async function session(deps: Deps, task: Task, type: TaskType, message: (steps: number) => string, wanted: number, log: (l: string) => void) {
  const limits = deps.config.limits
  // Keep enough of the call budget back for the reviews, if they run.
  const steps = Math.min(wanted, limits.max_model_calls - task.state.calls - (deps.config.model_review || deps.config.improve ? 6 : 0))
  const ms = (limits.max_minutes - task.state.minutes) * 60_000
  const tokens = limits.max_tokens - tokensUsed(task)
  if (steps < 5 || ms < 60_000 || tokens < 20_000) return undefined
  const started = Date.now()
  task.journal("session.started", { steps, repairs: task.state.repairs })
  const r: SessionResult = await deps.tasker!.run({ config: deps.config, taskRoot: task.root, type: type.id, model: deps.model ?? "", message: message(steps), maxSteps: steps, maxMs: ms, maxTokens: tokens, log })
  task.state.calls += r.steps
  for (const k of ["input", "output", "reasoning", "cacheRead"] as const) task.state.tokens[k] += r.tokens[k]
  task.state.cost += r.cost
  task.state.minutes += (Date.now() - started) / 60_000
  task.save()
  task.journal("session.done", { steps: r.steps, tools: r.tools, tokens: r.tokens, cost: r.cost, exit: r.exit, timedOut: r.timedOut, capped: r.capped, error: r.error, last_words: r.text.slice(-1500) })
  if (r.steps === 0 && r.error) throw new Blocked(0, "model", r.error)
  log(`session: ${r.steps} step(s), ${totalTokens(r.tokens)} tokens; task total ${tokensUsed(task)} of ${limits.max_tokens}${r.capped ? ", stopped at the token ceiling" : ""}${r.timedOut ? ", stopped at the time limit" : ""}${r.error ? `, error: ${r.error.slice(0, 200)}` : ""}`)
  return r
}

export async function make(opts: MakeOptions): Promise<MakeOutcome> {
  const { deps } = opts
  const log = opts.log ?? (() => {})
  const work = paths(deps.config).work
  const existing = opts.resume ? Task.open(/[\\/]/.test(opts.resume) ? opts.resume : join(work, opts.resume)) : undefined
  const type = loadType(existing?.state.type ?? opts.type ?? "cad-freecad")

  const missing = await prerequisites(deps, type)
  if (missing.length) return { kind: "blocked", id: existing?.state.id, missing, message: `blocked before starting: ${missing.join("; ")}` }

  const removed = cleanUp(deps.config, existing?.state.id)
  if (removed.length) log(`cleared ${removed.length} unfinished earlier run(s)`)
  const task = existing ?? Task.create(join(work, newTaskId(deps.config, type)), { id: "", type: type.id, topic: opts.topic, brief_confirmed: opts.briefConfirmed === true })
  if (!existing) task.state.id = task.root.split(/[\\/]/).pop()!
  if (opts.briefConfirmed) task.state.brief_confirmed = true
  task.state.fixture_run ||= usesDoubles(deps)
  task.state.stopped = undefined
  if (existing) task.state.improved = false
  // A resume grants calls, minutes and ideas again. The token ceiling is the task's and is not reset.
  if (existing) Object.assign(task.state, { repairs: 0, calls: 0, minutes: 0, ideas: task.state.card_passed ? 1 : 0 })
  task.save()
  log(`task ${task.state.id} (${type.id})${task.state.fixture_run ? " FIXTURE RUN: test doubles in use, output goes to fixture-out/, never submit/" : ""}`)
  if (!task.state.brief_confirmed) log(`NOT CONFIRMED: that the platform's ${type.id} brief is unchanged. Read it there; pass --brief-unchanged once you have.`)
  log(`budget: ${deps.config.limits.max_model_calls - task.state.calls} model calls, ${Math.round(deps.config.limits.max_minutes - task.state.minutes)} minutes, ${deps.config.limits.max_tokens - tokensUsed(task)} tokens left for this task`)
  if (!existing) layOutDesk(deps, task, type)

  try {
    return await drive(opts, task, type)
  } catch (e) {
    if (!(e instanceof Blocked)) throw e
    task.journal("blocked", { message: e.message })
    return { kind: "blocked", id: task.state.id, missing: [e.message], message: e.message }
  }
}

function stop(deps: Deps, task: Task, why: string): MakeOutcome {
  task.state.phase = "stopped"
  task.state.stopped = why
  task.save()
  task.journal("stopped", { why })
  writeFileSync(
    task.path("CHECK.md"),
    `# CHECK: ${task.state.id} — NOT FINISHED\n\nNo package was exported.\n\n## Where and why it stopped\n${why}\n\n## Open review comments\n${task.state.findings.map((f) => `- ${f}`).join("\n") || "- none recorded"}\n\n## Spent\n${task.state.calls} model calls, ${task.state.minutes.toFixed(0)} minutes, ${tokensUsed(task)} tokens in all. Ideas used: ${task.state.ideas}.\n\nThe work is in ${task.package}. Continue with: zeericks1 task resume ${task.state.id}\n`,
  )
  return { kind: "stopped", id: task.state.id, message: why }
}

/** Runs model calls that are not agent sessions and charges them to the task. */
async function charged<T>(deps: Deps, task: Task, work: (generator: NonNullable<Deps["generator"]>) => Promise<T>): Promise<T> {
  const real = deps.generator!
  const before = real.tokens?.()
  let calls = 0
  let characters = 0
  try {
    return await work({
      ...real,
      complete: async (req) => {
        calls++
        const reply = await real.complete(req)
        characters += req.system.length + req.user.length + reply.length
        return reply
      },
    })
  } finally {
    task.state.calls += calls
    // Where the provider reports no tokens, four characters a token is charged, so the ceiling still counts.
    task.state.review_tokens += before === undefined ? Math.ceil(characters / 4) : real.tokens!() - before
    task.save()
  }
}

/**
 * What an engineer does before signing off: has it read by others, then fixes what they found. It never blocks the
 * hand-over, and a change that stops it building or running is thrown away.
 */
async function improve(deps: Deps, task: Task, type: TaskType, passed: Rehearsal, log: (l: string) => void): Promise<[Rehearsal, Review?]> {
  const root = task.package
  const library = localLibrary(deps.config, type.domains)
  task.state.improved = true
  task.save()
  const { declaration } = readDeclaration(root)
  let review: Review
  try {
    if (!deps.generator || tokensUsed(task) >= deps.config.limits.max_tokens) return [passed]
    review = await charged(deps, task, (generator) => independentReviews({ type, root, declaration: declaration!, library, rehearsal: passed, generator, jev: deps.jev, log }))
  } catch (e) {
    log(`self-review skipped: ${(e as Error).message.slice(0, 200)}`)
    return [passed]
  }
  task.journal("self-review", { concerns: review.blocking, warnings: review.warnings.length })
  const concerns = [...review.blocking, ...passed.warnings.map((w) => `compiler ${w}`)]
  if (!concerns.length) return [passed, review]

  rmSync(task.path("best"), { recursive: true, force: true })
  cpSync(root, task.path("best"), { recursive: true })
  log(`improving: ${concerns.length} concern(s) from the self-review`)
  const message = (steps: number) =>
    [
      `Your package builds and runs. Before it is handed over, colleagues read it. You have ${steps} steps to make it better.`,
      "Fix what is right in their comments; ignore taste. If the idea itself is weak (given away, too easy, unsupported), repair it properly or replace it. Keep it building: run rehearse before you stop.",
      "",
      ...concerns.map((c, i) => `${i + 1}. ${c.slice(0, 1500)}`),
    ].join("\n")
  if (!(await session(deps, task, type, message, deps.config.limits.improve_steps, log))) return [passed, review]

  const checks = checkPackage({ root, type, form: returnForm(type.id), library })
  const again = listFiles(root).files.includes("task.json") ? await rehearse({ type, box: deps.box!(type), packageDir: root, workDir: task.path("rehearsal"), smokeRecord: smokeRecord(deps.config), log }) : undefined
  // The concerns recorded are those raised before the fix; the fix itself is not re-reviewed.
  if (again?.passed && !checks.blocking.length) return [again, review]
  log("the improvement did not run; handing over the version that did")
  task.journal("improve.reverted", { findings: [...checks.blocking, ...(again?.failures ?? [])] })
  rmSync(root, { recursive: true, force: true })
  cpSync(task.path("best"), root, { recursive: true })
  const restored = await rehearse({ type, box: deps.box!(type), packageDir: root, workDir: task.path("rehearsal"), smokeRecord: smokeRecord(deps.config), log })
  return [restored, review]
}

/** Phase one: an idea card the judge accepts, before a single file of the task exists. */
async function findIdea(deps: Deps, task: Task, type: TaskType, log: (l: string) => void): Promise<string | undefined> {
  const limits = deps.config.limits
  const library = localLibrary(deps.config, type.domains)
  const root = task.path("box", "idea")
  while (!task.state.card_passed) {
    const refused = () => `${task.state.ideas} idea(s) refused: ${task.state.rejected.map((r) => `${r.idea} (${r.why.join("; ")})`).join(" | ")}`
    if (task.state.ideas >= limits.max_ideas) return refused()
    if (task.state.ideas && tokensUsed(task) >= limits.idea_tokens) return `the idea budget of ${limits.idea_tokens} tokens is spent. ${refused()}`
    task.state.phase = "idea"
    task.save()
    mkdirSync(root, { recursive: true })
    log(`tasker: idea ${task.state.ideas + 1} of ${limits.max_ideas}`)
    if (!(await session(deps, task, type, (steps) => ideaMessage(deps, task, type, steps), limits.idea_steps, log))) return "the budget is spent before an idea was accepted"
    let checked = checkCard(root, type, library)
    if (checked.problems.length) {
      // One cheap chance to mend the card; the same idea, not a new one.
      for (const p of checked.problems) log(`card: ${p.slice(0, 300)}`)
      const mend = `Your idea card in /app/idea failed these free checks. Fix card.json and PROMPT.md only, then stop.\n${checked.problems.map((p) => `- ${p}`).join("\n")}`
      if (!(await session(deps, task, type, () => mend, 6, log))) return "the budget is spent before the card passed"
      checked = checkCard(root, type, library)
    }
    const judge = async () => {
      if (checked.problems.length) return { reasons: checked.problems, revisable: false }
      log("review: idea judge")
      return charged(deps, task, (generator) => judgeIdea({ type, card: checked.card!, prompt: checked.prompt, calculation: checked.calculation, library, generator }))
    }
    let verdict = await judge()
    // A sound idea with mendable defects is mended once: far cheaper than finding a new one.
    if (verdict.revisable) {
      for (const w of verdict.reasons) log(`idea to mend: ${w.slice(0, 300)}`)
      task.journal("idea.revise", { idea: checked.card?.idea, why: verdict.reasons })
      if (await session(deps, task, type, (steps) => reviseMessage(verdict.reasons, steps), limits.revise_steps, log)) {
        checked = checkCard(root, type, library)
        verdict = await judge()
      }
    }
    const why = verdict.reasons
    task.state.ideas++
    task.journal("idea.judged", { idea: checked.card?.idea, refused: why })
    if (!why.length) task.state.card_passed = true
    else {
      for (const w of why) log(`idea refused: ${w.slice(0, 300)}`)
      task.state.rejected.push({ idea: checked.card?.idea ?? "(no card)", why })
      shelve(task, "idea")
    }
    task.save()
  }
  return undefined
}

/** Puts a refused idea's folders aside so the next one starts clean. Nothing is deleted. */
export function shelve(task: Task, ...folders: string[]) {
  const to = task.path("box", "dropped", String(task.state.rejected.length))
  mkdirSync(to, { recursive: true })
  for (const f of folders) {
    const from = task.path("box", f)
    if (!existsSync(from)) continue
    cpSync(from, join(to, f), { recursive: true })
    for (const name of readdirSync(from)) rmSync(join(from, name), { recursive: true, force: true })
  }
}

async function drive(opts: MakeOptions, task: Task, type: TaskType): Promise<MakeOutcome> {
  const { deps } = opts
  const log = opts.log ?? (() => {})
  const limits = deps.config.limits
  const box = deps.box!(type)
  const library = localLibrary(deps.config, type.domains)
  const root = task.package
  type Kept = { replies?: Review["replies"]; seen?: Review["seen"]; hash?: string; blocking?: string[] }
  let kept: Kept = readJson(task.path("review-state.json")) ?? {}
  let comments = opts.comments

  for (;;) {
    // `improve` may have replaced the files, so the checks are always those of what is there now.
    if (!task.state.authored) {
      // A CAD idea is read once before money goes into building it, also with model_review off: refused means no build.
      const carded = deps.config.model_review || (deps.config.idea_review && type.family === "cad" && !!deps.generator)
      if (carded) {
        const refused = await findIdea(deps, task, type, log)
        if (refused) return stop(deps, task, refused)
      }
      task.state.phase = "author"
      task.save()
      log(carded ? "tasker: building the accepted idea" : "tasker: making the task")
      const message = (steps: number) => (carded ? buildMessage(deps, task, type, steps) : makeMessage(deps, task, type, steps))
      if (!(await session(deps, task, type, message, limits.agent_steps, log))) return stop(deps, task, "the budget is too small to start the build")
      task.state.authored = true
      task.save()
    }
    if (comments?.length) {
      const said = comments
      comments = undefined
      task.state.repairs++
      if (!(await session(deps, task, type, (steps) => repairMessage(said, steps), limits.repair_steps, log))) return stop(deps, task, "the budget is too small to start a session")
      // The comments may have changed what a reviewer should say: every reviewer looks again.
      kept = {}
    }

    task.state.phase = "check"
    task.save()
    const checks = checkPackage({ root, type, form: returnForm(type.id), library, ledger: ledger(deps.config, task.state.id).filter((u) => u.title !== "rejected") })
    let rehearsal: Rehearsal | undefined
    let findings = checks.blocking
    // The rehearsal costs no model call, so it runs even when static checks fail: one repair sees everything.
    if (listFiles(root).files.includes("task.json")) {
      rehearsal = await rehearse({ type, box, packageDir: root, workDir: task.path("rehearsal"), smokeRecord: smokeRecord(deps.config), log })
      findings = [...findings, ...rehearsal.failures]
    } else findings = [...findings, "no task.json in /app/package: the hand-in is not there yet"]
    task.journal("checked", { blocking: checks.blocking.length, rehearsal: rehearsal?.passed ?? null, warnings: checks.warnings.length })
    findings = [...new Set(findings)]
    let fatal: string[] = []

    const publish = (passed: Rehearsal, review?: Review): MakeOutcome => {
      task.state.phase = "export"
      task.state.findings = []
      task.save()
      const base = task.state.fixture_run ? join(deps.config.workspace, "fixture-out") : paths(deps.config).submit
      const out = exportPackage({
        type, form: returnForm(type.id), id: task.state.id, root, out: join(base, task.state.id), record: task.path("record"), rehearsal: passed, rehearsalDir: task.path("rehearsal"), checks: checkPackage({ root, type, form: returnForm(type.id), library }), review,
        fixture: task.state.fixture_run, briefConfirmed: task.state.brief_confirmed, journal: task.path("journal.jsonl"),
        tools: { model: deps.model ?? null, jev: review?.jev.used ? deps.config.jev.model : null, model_calls: task.state.calls, tokens: tokensUsed(task), cost: task.state.cost },
      })
      task.state.phase = "done"
      task.save()
      task.journal("exported", { dir: out.dir })
      writeFileSync(task.path("export.json"), JSON.stringify({ dir: out.dir }))
      log(`wrote ${out.dir}`)
      return { kind: "exported", id: task.state.id, dir: out.dir, fixture: task.state.fixture_run, estimate: review?.estimate, calls: task.state.calls }
    }

    // Builds and runs: that is the gate. The team does the testing online.
    if (!findings.length && rehearsal && !deps.config.model_review) {
      if (!deps.config.improve || task.state.improved) return publish(rehearsal)
      return publish(...(await improve(deps, task, type, rehearsal, log)))
    }
    // The improving pass broke it and it could not be mended: hand over the version that ran.
    if (task.state.improved && !deps.config.model_review && existsSync(task.path("best"))) {
      cpSync(task.path("best"), root, { recursive: true, force: true })
      task.journal("improve.reverted", { findings })
      log("the improvement did not run; handing over the version that did")
      rmSync(task.path("best"), { recursive: true, force: true })
      continue
    }
    // Bytes a review already rejected are not paid for twice.
    if (!findings.length && rehearsal && kept.hash === rehearsal.hash && kept.blocking?.length) findings = kept.blocking
    else if (!findings.length && rehearsal) {
      task.state.phase = "review"
      task.save()
      if (tokensUsed(task) >= limits.max_tokens) return stop(deps, task, `the token ceiling of ${limits.max_tokens} is reached before review`)
      const { declaration } = readDeclaration(root)
      let review: Review
      try {
        review = await charged(deps, task, (generator) => independentReviews({ type, root, declaration: declaration!, library, rehearsal: rehearsal!, generator, jev: deps.jev, previous: kept, log }))
      } catch (e) {
        if (e instanceof Blocked) throw e
        return stop(deps, task, `the review could not run: ${(e as Error).message}`)
      }
      // A prompt that still gives the idea away after a repair is the idea's fault, not the wording's.
      const gaveAway = (r?: Review["replies"]) => (r?.reader as { idea_given_away?: boolean } | undefined)?.idea_given_away === true
      fatal = [...rootFaults(review.replies), ...(gaveAway(kept.replies) && gaveAway(review.replies) && task.state.repairs > 0 ? ["the public text still gives the idea away after a repair"] : [])]
      kept = { replies: review.replies, seen: review.seen, hash: rehearsal.hash, blocking: review.blocking }
      writeFileSync(task.path("review-state.json"), JSON.stringify(kept, null, 2))
      task.journal("reviewed", { blocking: review.blocking, root: fatal, warnings: review.warnings.length, jev: review.jev, estimate: review.estimate })
      if (!review.blocking.length) return publish(rehearsal, review)
      findings = review.blocking
    }

    task.state.findings = findings
    task.save()
    for (const f of findings) log(`review comment: ${f.slice(0, 300)}`)

    if (fatal.length) {
      // No edit removes a fault of the idea: drop it rather than pay to patch it.
      const idea = readDeclaration(root).declaration?.idea ?? "(unnamed)"
      log(`idea dropped: ${fatal.join("; ")}`)
      task.state.rejected.push({ idea, why: fatal })
      task.state.card_passed = false
      task.state.authored = false
      task.state.repairs = 0
      shelve(task, "package", "idea")
      writeFileSync(task.path("box", "NOTEBOOK.md"), `# Notebook\nDropped: ${idea} (${fatal.join("; ")})\n`)
      kept = {}
      writeFileSync(task.path("review-state.json"), "{}")
      task.journal("idea.dropped", { idea, why: fatal })
      task.save()
      if (task.state.ideas >= limits.max_ideas) return stop(deps, task, `idea dropped and no idea left: ${idea} (${fatal.join("; ")})`)
      continue
    }

    if (task.state.repairs >= limits.max_repairs) return stop(deps, task, `still failing after ${task.state.repairs} repair session(s): ${findings.join(" | ").slice(0, 3000)}`)
    task.state.phase = "repair"
    task.state.repairs++
    task.save()
    log(`tasker: repair ${task.state.repairs} of ${limits.max_repairs}`)
    const r = await session(deps, task, type, (steps) => repairMessage(findings.map((f) => f.slice(0, 1500)), steps), limits.repair_steps, log)
    if (!r) return stop(deps, task, `budget spent (${task.state.calls} model calls, ${task.state.minutes.toFixed(0)} min, ${tokensUsed(task)} tokens) with comments open: ${findings.join(" | ").slice(0, 3000)}`)
  }
}

export { appModel }

export const readSubmitReport = (dir: string) => (existsSync(join(dir, "CHECK.md")) ? readFileSync(join(dir, "CHECK.md"), "utf8") : "")
