import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { DEFAULT_IMAGE, jevKey, paths, type Config } from "./config"
import { ruleReader } from "./deps"
import { topicsFor } from "./research/topics"
import { makeGenerator, type Generator } from "./generator"
import { TypeSafeJev } from "./jev/adapter"
import { RunnerUnavailable, resolveRunner, type FreecadRunner } from "./freecad/runner"
import { makeEmbedder, type Embedder } from "./research/embed"
import { ingest, localChunks } from "./research/ingest"
import { makeStore, type VectorStore } from "./research/store"
import { ResearchTools } from "./research/tools"
import { readStatus, selftestAuthority, setMarker, type Marker, type MarkerState } from "./status"
import { nowIso, readJson, sha256, writeJson } from "./util"

export interface SelftestOutcome {
  marker: Marker
  state: MarkerState
  detail: string
  lines: string[]
}

class Report {
  lines: string[] = []
  failed = 0
  ok(name: string, detail = "") {
    this.lines.push(`  ok    ${name}${detail ? `  (${detail})` : ""}`)
  }
  fail(name: string, detail = "") {
    this.failed++
    this.lines.push(`  FAIL  ${name}${detail ? `  (${detail})` : ""}`)
  }
  check(name: string, cond: boolean, detail = "") {
    cond ? this.ok(name, detail) : this.fail(name, detail)
  }
}

const done = (marker: Marker, state: MarkerState, detail: string, r: Report): SelftestOutcome => ({ marker, state, detail, lines: r.lines })

/** Records the outcome. `verified` is only ever written from here, with the authority token. */
export function record(config: Config, name: string, o: SelftestOutcome) {
  setMarker(config, o.marker, o.state, `zeericks1 selftest ${name}`, o.detail, o.state === "verified" ? selftestAuthority() : undefined)
  return o
}

// ---------------------------------------------------------------- freecad

export async function selftestFreecad(config: Config, opts: { runner?: FreecadRunner } = {}): Promise<SelftestOutcome> {
  const r = new Report()
  let runner = opts.runner
  if (!runner) {
    try {
      runner = await resolveRunner(config)
    } catch (e) {
      if (e instanceof RunnerUnavailable) return done("freecad", "pending", e.message, r)
      throw e
    }
  }
  const info = await runner.info()
  r.check(`freecadcmd reports ${config.freecad_expected_version}`, info.version === config.freecad_expected_version, `runner ${info.kind}, reported ${info.version ?? "nothing"}${info.digest ? `, digest ${info.digest}` : ""}`)
  if (runner.kind === "docker") {
    const want = DEFAULT_IMAGE.split("@")[1]!
    r.check("image digest is the one the platform's build screen recorded", info.digest?.split("@")[1] === want, info.digest ? `have ${info.digest.split("@")[1]}, platform ${want}` : "image not on this machine; run: zeericks1 setup")
  }

  const dir = join(config.workspace, "selftest", "freecad")
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  copyFileSync(new URL("./freecad/selftest.py", import.meta.url), join(dir, "selftest.py"))
  const run = await runner.run({ script: join(dir, "selftest.py"), args: ["out"], timeoutS: config.limits.freecad_timeout_s, workdir: dir })
  writeFileSync(join(dir, "run.log"), `exit ${run.exitCode} timedOut=${run.timedOut} ms=${run.durationMs}\n${run.stdout}\n${run.stderr}`)
  r.check("selftest script ran under freecadcmd", run.ok, `exit ${run.exitCode}, ${run.durationMs} ms`)
  const result = readJson<{ version: string; checks: Record<string, { ok: boolean; detail: string }>; observations: Record<string, unknown> }>(join(dir, "out", "selftest-freecad.json"))
  if (!result) r.fail("selftest wrote its result file", "see selftest/freecad/run.log")
  else {
    r.check("script-side FreeCAD version matches", result.version === config.freecad_expected_version, result.version)
    for (const [name, c] of Object.entries(result.checks)) r.check(name, c.ok, c.detail)
    r.lines.push(`  note  saved file has GuiDocument.xml: ${String(result.observations.has_GuiDocument_xml)}; visibility properties: ${JSON.stringify(result.observations.visibility_property)}`)
    r.lines.push(`  note  trivial grade ${String(result.observations.trivial_grade_seconds)} s, open ${String(result.observations.open_seconds)} s`)
    writeJson(join(config.workspace, "status", "freecad-observations.json"), { at: nowIso(), runner: info, observations: result.observations })
  }
  if (runner.synthetic) return done("freecad", "pending", "a synthetic runner cannot verify anything", r)
  const detail = `${info.kind} ${info.version ?? "?"}${info.digest ? ` ${info.digest}` : ""}`
  return r.failed ? done("freecad", "failed", `${r.failed} check(s) failed; ${detail}`, r) : done("freecad", "verified", detail, r)
}

// ---------------------------------------------------------------- jev

export async function selftestJev(config: Config, opts: { fetch?: typeof fetch; env?: Record<string, string | undefined> } = {}): Promise<SelftestOutcome> {
  const r = new Report()
  const env = opts.env ?? process.env
  const key = jevKey(config, env)
  if (!key) return done("jev", "pending", `${config.jev.api_key_env} not set`, r)
  const fixture = Boolean(opts.fetch)
  const doFetch = opts.fetch ?? ((u: string, i: RequestInit) => fetch(u, i))
  const jev = new TypeSafeJev(config, { fetch: doFetch as never, env, noCache: true })

  const models = await jev.models()
  r.check("GET /v1/models answers", models.ok, models.ok ? `${models.names.length} model(s)` : models.reason)
  const state = "Our API integration started returning 500 errors on every request about 20 minutes ago, and we cannot process any customer orders."
  const t0 = Date.now()
  const res = await jev.request(state, {
    department: { type: "choice", instructions: "Which team should handle this", criteria: { billing: "Payment or subscription issues", technical: "Bugs or integration problems", sales: "Pricing or account questions" } },
    frustration: { type: "score", instructions: "How frustrated the customer appears", criteria: ["Calm", "Frustrated but civil", "Very angry"] },
    is_urgent: { type: "noul", instructions: "The message conveys urgency or time-sensitivity" },
  })
  r.check("one synthetic request validates against the documented schema, IDs and value ranges", res.ok, res.ok ? `${Date.now() - t0} ms, model ${res.model}` : res.reason)
  let resolved: string | undefined
  if (res.ok) {
    resolved = res.model
    const a = res.answers as { department: { choice: string }; is_urgent: { noul: number } }
    r.check("answers use the supplied IDs and sensible values", a.department.choice === "technical" && a.is_urgent.noul > 0.5, `choice ${a.department.choice}, noul ${a.is_urgent.noul}`)
  }

  // Error behaviour, recorded rather than assumed.
  const call = async (hdr: Record<string, string>, body: unknown) => {
    const x = await doFetch(`${config.jev.base_url}/v1/systemone`, { method: "POST", headers: { "Content-Type": "application/json", ...hdr }, body: JSON.stringify(body) })
    return x.status
  }
  const bad = await call({ Authorization: "Bearer zr1-invalid-key" }, { state: "x", model: config.jev.model, questions: { q: { type: "noul", instructions: "x" } } })
  r.check("an invalid key is rejected (401 or 403)", bad === 401 || bad === 403, `HTTP ${bad}`)
  const malformed = await call({ Authorization: `Bearer ${key}` }, { state: "x", model: config.jev.model, questions: {} })
  r.check("a request with no questions is rejected (400 or 422)", malformed === 400 || malformed === 422, `HTTP ${malformed}`)

  // Pin an explicit model ID: a floating alias is resolved once and written to the config.
  if (resolved && /latest/i.test(config.jev.model)) {
    const file = join(config.workspace, "zeericks1.json")
    const cfg = readJson<Record<string, unknown>>(file) ?? {}
    cfg.jev = { ...((cfg.jev as object) ?? {}), model: resolved }
    if (!fixture) writeJson(file, cfg)
    r.lines.push(`  note  pinned jev.model to ${resolved} (was alias ${config.jev.model}) in ${file}${fixture ? " [not written: fixture]" : ""}`)
    const again = await new TypeSafeJev({ ...config, jev: { ...config.jev, model: resolved } }, { fetch: doFetch as never, env, noCache: true }).noul("x", "x is a letter")
    r.check("the pinned model ID is accessible", again.ok, again.ok ? again.model : again.reason)
  }
  if (fixture) return done("jev", "pending", "a fixture fetch cannot verify the live interface", r)
  const detail = `model ${resolved ?? "?"}`
  return r.failed ? done("jev", "failed", `${r.failed} check(s) failed`, r) : done("jev", "verified", detail, r)
}

// ---------------------------------------------------------------- research

export interface KnownClause { doc_id: string; clause: string; page: number; edition: string }

export async function selftestResearch(
  config: Config,
  opts: { manifest?: string; store?: VectorStore; embedder?: Embedder; generator?: Generator } = {},
): Promise<SelftestOutcome> {
  const r = new Report()
  const manifest = opts.manifest ?? join(config.workspace, "sources.json")
  if (!existsSync(manifest)) return done("research", "pending", `no manifest at ${manifest}; place the books and write sources.json`, r)
  const store = opts.store ?? makeStore(config)
  const embedder = opts.embedder ?? makeEmbedder(config)
  let generator = opts.generator
  if (!generator)
    try {
      generator = makeGenerator(config)
    } catch {
      r.lines.push("  note  no generation model: rule cards are not extracted in this run")
    }
  const settled = async (c: "chunks" | "rules") => (store.settle ? store.settle(c) : store.count(c))
  const first = await ingest({ config, manifestPath: manifest, store, embedder })
  const tools = new ResearchTools(config, store, embedder)
  // Reading cards costs model calls: only when the index holds too few for a spot check.
  if (generator && first.docs > 0 && (await settled("rules")) < 20) {
    const read = ruleReader(config, tools, generator, 6)
    const subjects = topicsFor(config.domain).slice(0, 4)
    const sample = subjects.length ? subjects : ["shall be at least minimum limit"]
    first.rules = (await read(sample)).cards
  }
  const c1 = [await settled("chunks"), await settled("rules")]
  const smallest = localChunks(config, manifest).reduce((m, c) => m.set(c.doc_id, (m.get(c.doc_id) ?? 0) + 1), new Map<string, number>())
  const again = [...smallest.entries()].sort((a, b) => a[1] - b[1])[0]?.[0]
  const second = await ingest({ config, manifestPath: manifest, store, embedder, force: again ? [again] : false })
  const c2 = [await settled("chunks"), await settled("rules")]
  r.check("ingest finds documents", first.docs > 0, `${first.docs} doc(s), ${first.chunks} chunk(s), ${first.rules} rule card(s); skipped ${first.skipped.length}`)
  r.check("ingesting twice leaves no duplicates", c1[0] === c2[0] && c1[1] === c2[1] && second.chunks === first.chunks, `chunks ${c1[0]}→${c2[0]}, rules ${c1[1]}→${c2[1]}`)

  const knownFile = join(config.workspace, "index", "known-clauses.json")
  const known = readJson<KnownClause[]>(knownFile)
  if (!known || known.length < 10) r.fail("ten known clauses", `write ${knownFile} with at least ten {doc_id, clause, page, edition} entries from your own books`)
  else {
    const wrong: string[] = []
    for (const k of known) {
      const got = await tools.research_fetch({ doc_id: k.doc_id, clause: k.clause, edition: k.edition })
      if (!got.found || !got.evidence.some((e) => e.page === k.page && e.edition === k.edition)) wrong.push(`${k.doc_id} ${k.clause}`)
    }
    r.check(`${known.length} known clauses return the right page and edition`, wrong.length === 0, wrong.length ? `wrong: ${wrong.join(", ")}` : "")
  }
  const tables = await store.lookup("chunks", { kind: "table" }, 5000)
  const unflagged = tables.filter((t) => t.numeric === true && !(t.flags as string[]).includes("numeric_table_unchecked"))
  r.check("numeric tables are flagged for a page check", unflagged.length === 0, `${tables.length} table chunk(s)`)
  const spot = readJson<{ checked: number; errors: number }>(join(config.workspace, "index", "spot-check.json"))
  if (!spot || spot.checked < 20) r.fail("spot-check of twenty rule cards recorded", "run: zeericks1 research spot-check, check each card against its page, then record it with --record")
  else r.ok("spot-check recorded", `${spot.errors}/${spot.checked} wrong (${Math.round((spot.errors / spot.checked) * 100)}%)`)
  if (first.synthetic || store.synthetic) return done("research", "pending", "the index holds synthetic fixture sources and cannot be verified", r)
  const detail = `${store.kind}, embedder ${embedder.id}${embedder.stub ? " (lexical stand-in)" : ""}, ${c2[0]} chunks, ${c2[1]} cards`
  return r.failed ? done("research", "failed", `${r.failed} check(s) failed; ${detail}`, r) : done("research", "verified", detail, r)
}

// ---------------------------------------------------------------- make

export function selftestMake(config: Config): SelftestOutcome {
  const r = new Report()
  const status = readStatus(config)
  const { submit, work } = paths(config)
  const dirs = existsSync(submit) ? readdirSync(submit).filter((d) => existsSync(join(work, d, "record", "manifest.json"))).sort((a, b) => statSync(join(submit, b)).mtimeMs - statSync(join(submit, a)).mtimeMs) : []
  if (dirs.length === 0) return done("make", "pending", "no real package in submit/ yet", r)
  const id = dirs[0]!
  const dir = join(submit, id)
  const m = JSON.parse(readFileSync(join(work, id, "record", "manifest.json"), "utf8")) as { fixture_run: boolean; ai_authored: boolean; upload_files: Record<string, { sha256: string }> }
  for (const k of ["freecad", "research"] as const) r.check(`${k} marker is verified`, status[k].state === "verified", status[k].state)
  r.check("package is not a fixture run", m.fixture_run === false)
  r.check("package carries the AI-authored label", m.ai_authored === true && readFileSync(join(dir, "READ-ME-DO-NOT-UPLOAD.txt"), "utf8").includes("AI-authored"))
  const bad = Object.entries(m.upload_files ?? {}).filter(([f, v]) => !existsSync(join(dir, f)) || sha256(readFileSync(join(dir, f))) !== v.sha256)
  r.check("every upload file matches its recorded hash", bad.length === 0, bad.map(([f]) => f).join(", "))
  r.check("the record holds form.json, CHECK.md and the rehearsal log", ["form.json", "CHECK.md", "evidence/rehearsal.log"].every((f) => existsSync(join(work, id, "record", f))))
  return r.failed ? done("make", "failed", `${r.failed} check(s) failed in ${id}`, r) : done("make", "verified", `package ${id} intact`, r)
}

export async function runSelftest(name: "freecad" | "jev" | "research" | "make", config: Config) {
  const o = name === "freecad" ? await selftestFreecad(config) : name === "jev" ? await selftestJev(config) : name === "research" ? await selftestResearch(config) : selftestMake(config)
  return record(config, name, o)
}
