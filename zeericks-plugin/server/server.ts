/**
 * The studio as an MCP server for Claude Code. Claude's own agents are the tasker and the reviewers; everything that
 * must not depend on a model's word (the box, the library, the card checks, the rehearsal, the export) runs here,
 * from the same code `zeericks1 make` uses.
 */
import { appendFileSync, cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { createInterface } from "node:readline"
import { dockerBox, digestProblem } from "../core/src/box"
import { loadConfig, paths, smokeRecord, type Config } from "../core/src/config"
import { checkCard, checkPackage, localLibrary, standardsIn } from "../core/src/delivery/checks"
import { exportPackage } from "../core/src/delivery/export"
import { listFiles, packageHash, readDeclaration } from "../core/src/delivery/package"
import { rehearse, type Rehearsal } from "../core/src/delivery/rehearsal"
import { impliedBlocking, independentReviews, judgeIdea, validateReply, type Review, type ReviewerName } from "../core/src/delivery/review"
import type { Deps } from "../core/src/deps"
import { DESK_TOOLS, deskCall, ledger, type Desk, type ToolReply } from "../core/src/desk/server"
import { dockerAvailable } from "../core/src/freecad/runner"
import type { Generator } from "../core/src/generator"
import { newTaskId } from "../core/src/housekeeping"
import { makeJev, UnavailableJev } from "../core/src/jev/adapter"
import { buildMessage, ideaMessage, layOutDesk, reviseMessage, shelve } from "../core/src/make"
import { makeEmbedder } from "../core/src/research/embed"
import { makeStore } from "../core/src/research/store"
import { ResearchTools, TOOL_DEFS } from "../core/src/research/tools"
import { Task } from "../core/src/task"
import { loadType, returnForm, typeIds, type TaskType } from "../core/src/types"
import { hashOf, nowIso, readJson, writeJson } from "../core/src/util"

const config: Config = loadConfig(process.env.ZEERICKS1_WORKSPACE || process.cwd(), process.env)
const currentFile = join(config.workspace, "status", "plugin-current.json")
const deps = { config } as Deps

function open(id?: string): { task: Task; type: TaskType } {
  const name = id ?? readJson<{ id: string }>(currentFile)?.id
  if (!name) throw new Error("no current task: call new_task first")
  if (!/^[a-z0-9-]+$/i.test(name)) throw new Error(`bad task id ${name}`)
  const task = Task.open(join(paths(config).work, name))
  return { task, type: loadType(task.state.type) }
}

function desk(): Desk {
  const { task, type } = open()
  const scoped = { ...config, domain: type.domains[0] ?? config.domain }
  let tools: ResearchTools | undefined
  try {
    tools = new ResearchTools(scoped, makeStore(scoped), makeEmbedder(scoped))
  } catch {
    tools = undefined
  }
  return { config: scoped, type, taskRoot: task.root, box: dockerBox(type), tools, jev: makeJev(config) }
}

/** Records what a reviewer would be shown, and answers with a canned reply so the same code can build every packet. */
function capture() {
  const asked: { system: string; user: string }[] = []
  const generator: Generator = {
    kind: "capture",
    synthetic: true,
    async complete(req) {
      asked.push({ system: req.system, user: req.user })
      return JSON.stringify({ pass: true, blocking: [], warnings: [], idea_given_away: false, causes: { a: false, b: false, c: false, d: false }, decision: "ship" })
    },
  }
  return { generator, asked }
}

const needsCard = (task: Task, type: TaskType) => type.family === "cad" && config.idea_review && !task.state.card_passed
const cardHash = (task: Task) => {
  const checked = checkCard(task.path("box", "idea"), loadType(task.state.type), localLibrary(config, loadType(task.state.type).domains))
  return { checked, hash: hashOf({ card: checked.card, prompt: checked.prompt, calculation: checked.calculation }) }
}

async function ideaPacket() {
  const { task, type } = open()
  if (task.state.phase === "stopped") throw new Error(`the task is stopped: ${task.state.stopped}`)
  const { checked, hash } = cardHash(task)
  if (checked.problems.length) return { ready: false, mend_the_card_first: checked.problems }
  const { generator, asked } = capture()
  // The canned reply does not satisfy the idea judge's shape; only what it was asked matters here.
  await judgeIdea({ type, card: checked.card!, prompt: checked.prompt, calculation: checked.calculation, library: localLibrary(config, type.domains), generator }).catch(() => {})
  if (!asked[0]) throw new Error("the review packet could not be built")
  writeJson(task.path("idea-packet.json"), { hash })
  return { ready: true, instructions: asked[0].system, material: asked[0].user }
}

async function ideaVerdict(reply: unknown) {
  const { task, type } = open()
  if (task.state.card_passed) throw new Error("an idea is already accepted for this task")
  if (task.state.phase === "stopped") throw new Error(`the task is stopped: ${task.state.stopped}`)
  const { checked, hash } = cardHash(task)
  if (checked.problems.length) throw new Error(`the card does not pass the free checks: ${checked.problems.join("; ")}`)
  if (readJson<{ hash: string }>(task.path("idea-packet.json"))?.hash !== hash) throw new Error("the card changed since the judge saw it: get idea_review_packet and judge it again")
  const generator: Generator = { kind: "recorded", synthetic: false, complete: async () => (typeof reply === "string" ? reply : JSON.stringify(reply)) }
  const verdict = await judgeIdea({ type, card: checked.card!, prompt: checked.prompt, calculation: checked.calculation, library: localLibrary(config, type.domains), generator })
  if (verdict.revisable && !task.state.revised) {
    task.state.revised = true
    task.save()
    task.journal("idea.revise", { idea: checked.card!.idea, why: verdict.reasons })
    return { accepted: false, revise_this_idea_message: reviseMessage(verdict.reasons, config.limits.revise_steps) }
  }
  task.state.revised = false
  task.state.ideas++
  task.journal("idea.judged", { idea: checked.card!.idea, refused: verdict.reasons })
  if (verdict.pass) {
    task.state.card_passed = true
    task.state.phase = "author"
    task.save()
    return { accepted: true, build_message: buildMessage(deps, task, type, 60) }
  }
  task.state.rejected.push({ idea: checked.card!.idea, why: verdict.reasons })
  shelve(task, "idea")
  if (task.state.ideas >= config.limits.max_ideas) {
    task.state.phase = "stopped"
    task.state.stopped = `${task.state.ideas} idea(s) refused; nothing is built`
    task.save()
    return { accepted: false, reasons: verdict.reasons, stop: task.state.stopped }
  }
  task.save()
  return { accepted: false, reasons: verdict.reasons, next_idea_message: ideaMessage(deps, task, type, config.limits.idea_steps) }
}

/** Four reviewers and the export look at the same bytes: one rehearsal serves them. */
const rehearsed = new Map<string, Rehearsal>()

async function checkAndRehearse(task: Task, type: TaskType) {
  const root = task.package
  const checks = checkPackage({ root, type, form: returnForm(type.id), library: localLibrary(config, type.domains), ledger: ledger(config, task.state.id).filter((u) => u.title !== "rejected") })
  if (!listFiles(root).files.includes("task.json")) throw new Error("no task.json in /app/package: the hand-in is not there yet")
  const key = `${task.state.id} ${packageHash(root)}`
  const rehearsal = rehearsed.get(key) ?? (await rehearse({ type, box: dockerBox(type), packageDir: root, workDir: task.path("rehearsal"), smokeRecord: smokeRecord(config) }))
  if (rehearsal.passed) rehearsed.set(key, rehearsal)
  return { checks, rehearsal }
}

const REVIEWER_ORDER: ReviewerName[] = ["reader", "checker", "attacker", "judge"]

async function reviewPacket(who: ReviewerName, others?: unknown) {
  const { task, type } = open()
  const { rehearsal } = await checkAndRehearse(task, type)
  const { declaration } = readDeclaration(task.package)
  if (!rehearsal.passed || !declaration) return { ready: false, fix_first: rehearsal.failures }
  const { generator, asked } = capture()
  await independentReviews({ type, root: task.package, declaration, library: localLibrary(config, type.domains), rehearsal, generator, jev: new UnavailableJev("not used for packets") })
  const request = asked[REVIEWER_ORDER.indexOf(who)]
  if (!request) throw new Error(`no packet for ${who}`)
  const material = who === "judge" && others ? JSON.stringify({ ...JSON.parse(request.user), other_reviews: others }) : request.user
  return { ready: true, instructions: request.system, material }
}

function asReview(replies: Record<string, unknown>): Review {
  const out: Review = { replies: {}, seen: {}, blocking: [], warnings: [], jev: { used: false } }
  for (const who of REVIEWER_ORDER) {
    if (!replies[who]) continue
    const reply = validateReply(who)(replies[who])
    out.replies[who] = reply
    out.blocking.push(...impliedBlocking(who, reply).map((b) => `${who}: ${b}`))
    out.warnings.push(...reply.warnings.map((w) => `${who}: ${w}`))
  }
  const estimate = Number((out.replies.judge as { acceptance_percent?: unknown } | undefined)?.acceptance_percent)
  if (Number.isFinite(estimate)) out.estimate = estimate
  return out
}

async function exportTask(replies: Record<string, unknown> | undefined, briefConfirmed: boolean) {
  const { task, type } = open()
  if (needsCard(task, type)) throw new Error("export refused: no idea of this task was accepted")
  const { checks, rehearsal } = await checkAndRehearse(task, type)
  if (briefConfirmed) task.state.brief_confirmed = true
  const review = replies && Object.keys(replies).length ? asReview(replies) : undefined
  const out = exportPackage({
    type, form: returnForm(type.id), id: task.state.id, root: task.package, out: join(paths(config).submit, task.state.id), record: task.path("record"),
    rehearsal, rehearsalDir: task.path("rehearsal"), checks, review, fixture: false, briefConfirmed: task.state.brief_confirmed,
    journal: task.path("journal.jsonl"), tools: { model: "claude-code", jev: null },
  })
  task.state.phase = "done"
  task.state.authored = true
  task.save()
  task.journal("exported", { dir: out.dir })
  return { submit_folder: out.dir, check_notes: join(task.path("record"), "CHECK.md"), open_concerns: review?.blocking ?? "no reviews were passed to export_task" }
}

async function status() {
  const out: Record<string, unknown> = { workspace: config.workspace, types: typeIds(), docker: (await dockerAvailable()) ? "reachable" : "NOT reachable: start Docker Desktop" }
  const type = loadType("cad-freecad")
  if (out.docker === "reachable") out.cad_image = (await digestProblem(type, dockerBox(type))) ?? "ready"
  out.design_standards = standardsIn(config, type.domains).map((s) => s.doc_id)
  const current = readJson<{ id: string }>(currentFile)?.id
  if (current && existsSync(join(paths(config).work, current, "state.json"))) {
    const s = open(current).task.state
    out.current_task = { id: s.id, type: s.type, phase: s.phase, idea_accepted: s.card_passed, ideas_judged: s.ideas, stopped: s.stopped }
  }
  return out
}

function newTask(typeId: string, topic?: string) {
  const type = loadType(typeId)
  const task = Task.create(join(paths(config).work, newTaskId(config, type)), { id: "", type: type.id, topic, brief_confirmed: false })
  task.state.id = task.root.split(/[\\/]/).pop()!
  const cardNeeded = type.family === "cad" && config.idea_review
  task.state.phase = cardNeeded ? "idea" : "author"
  task.save()
  layOutDesk(deps, task, type)
  mkdirSync(join(config.workspace, "status"), { recursive: true })
  writeJson(currentFile, { id: task.state.id, at: nowIso() })
  return { id: task.state.id, idea_first: cardNeeded, message: cardNeeded ? ideaMessage(deps, task, type, config.limits.idea_steps) : "Make the task: read every file in /app/brief/ and /app/kit/, then build and rehearse." }
}

const text = (v: unknown): ToolReply => ({ text: typeof v === "string" ? v : JSON.stringify(v, null, 1) })
const obj = (properties: Record<string, unknown> = {}, required: string[] = []) => ({ type: "object", properties, required })

const STUDIO_TOOLS = [
  { name: "studio_status", description: "Workspace, Docker, the CAD image, design standards in the library and the current task.", inputSchema: obj() },
  { name: "new_task", description: "Start a task and make it current. Returns the message for the idea or build session.", inputSchema: obj({ type: { type: "string" }, topic: { type: "string" } }, ["type"]) },
  { name: "use_task", description: "Make an earlier task current.", inputSchema: obj({ id: { type: "string" } }, ["id"]) },
  { name: "idea_review_packet", description: "For the idea judge only: the free checks of the idea card, then the exact instructions and material to judge.", inputSchema: obj() },
  { name: "record_idea_verdict", description: "For the orchestrator only: record the idea judge's JSON reply unchanged. Decides accept, retry or stop.", inputSchema: obj({ reply: { type: "object" } }, ["reply"]) },
  { name: "review_packet", description: "For one reviewer: instructions and exactly the material that reviewer may see. who: reader, checker, attacker or judge.", inputSchema: obj({ who: { type: "string", enum: REVIEWER_ORDER }, other_reviews: { type: "object" } }, ["who"]) },
  { name: "export_task", description: "For the orchestrator only: checks and rehearses the current task and writes the submit folder. reviews: the four reviewer replies by name.", inputSchema: obj({ reviews: { type: "object" }, brief_confirmed: { type: "boolean", description: "true only if the user says they re-read the platform brief" } }) },
  { name: "record_result", description: "Record what the platform said about a task as a lesson the next task of that type reads first.", inputSchema: obj({ id: { type: "string" }, lesson: { type: "string" } }, ["id", "lesson"]) },
]

async function call(name: string, args: Record<string, unknown>): Promise<ToolReply> {
  if (name === "studio_status") return text(await status())
  if (name === "new_task") return text(newTask(String(args.type), args.topic ? String(args.topic) : undefined))
  if (name === "use_task") {
    const { task } = open(String(args.id))
    writeJson(currentFile, { id: task.state.id, at: nowIso() })
    return text({ current: task.state.id, phase: task.state.phase })
  }
  if (name === "idea_review_packet") return text(await ideaPacket())
  if (name === "record_idea_verdict") return text(await ideaVerdict(args.reply))
  if (name === "review_packet") return text(await reviewPacket(args.who as ReviewerName, args.other_reviews))
  if (name === "export_task") return text(await exportTask(args.reviews as Record<string, unknown> | undefined, args.brief_confirmed === true))
  if (name === "record_result") {
    const { task } = open(String(args.id))
    mkdirSync(join(config.workspace, "lessons"), { recursive: true })
    appendFileSync(join(config.workspace, "lessons", `${task.state.type}.md`), `- ${nowIso().slice(0, 10)} ${task.state.id}: ${String(args.lesson)}\n`)
    return text("lesson added")
  }
  const { task, type } = open()
  if (name === "box_write" && needsCard(task, type) && /^(\/app\/)?(\.\/)?package\//.test(String(args.path ?? "")))
    throw new Error("nothing is built before an idea is accepted: write only under /app/idea/ and /app/NOTEBOOK.md")
  return deskCall(desk(), name, args)
}

const send = (msg: unknown) => process.stdout.write(JSON.stringify(msg) + "\n")
for await (const line of createInterface({ input: process.stdin })) {
  if (!line.trim()) continue
  let req: { id?: number | string; method: string; params?: { name?: string; arguments?: Record<string, unknown>; protocolVersion?: string } }
  try {
    req = JSON.parse(line)
  } catch {
    send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "parse error" } })
    continue
  }
  if (req.id === undefined) continue
  if (req.method === "initialize") send({ jsonrpc: "2.0", id: req.id, result: { protocolVersion: req.params?.protocolVersion ?? "2024-11-05", capabilities: { tools: {} }, serverInfo: { name: "zeericks-desk", version: "0.1.0" } } })
  else if (req.method === "ping") send({ jsonrpc: "2.0", id: req.id, result: {} })
  else if (req.method === "tools/list") send({ jsonrpc: "2.0", id: req.id, result: { tools: [...STUDIO_TOOLS, ...DESK_TOOLS, ...TOOL_DEFS] } })
  else if (req.method === "tools/call") {
    try {
      const out = await call(req.params?.name ?? "", req.params?.arguments ?? {})
      send({ jsonrpc: "2.0", id: req.id, result: { content: [{ type: "text", text: out.text }, ...(out.images ?? []).map((i) => ({ type: "image", ...i }))] } })
    } catch (e) {
      send({ jsonrpc: "2.0", id: req.id, result: { isError: true, content: [{ type: "text", text: (e as Error).message }] } })
    }
  } else send({ jsonrpc: "2.0", id: req.id, error: { code: -32601, message: `method not found: ${req.method}` } })
}
