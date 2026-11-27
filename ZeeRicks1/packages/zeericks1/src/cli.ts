#!/usr/bin/env bun
import { mkdirSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { addBooks, convertBooks, listBooks } from "./books/books"
import { digestProblem, dockerBox } from "./box"
import { jevKey, loadConfig, type Config } from "./config"
import { buildDeps, ruleReader } from "./deps"
import { standardsIn } from "./delivery/checks"
import { serveDesk } from "./desk/server"
import { dockerAvailable } from "./freecad/runner"
import { appModel, makeGenerator } from "./generator"
import { initWorkspace } from "./init"
import { makeJev } from "./jev/adapter"
import { make, prerequisites, type MakeOutcome } from "./make"
import { serveMcp } from "./mcp"
import { makeEmbedder } from "./research/embed"
import { ingest, markChecked } from "./research/ingest"
import { spotCheckSheet } from "./research/sheet"
import { makeStore } from "./research/store"
import { ResearchTools } from "./research/tools"
import { topicsFor } from "./research/topics"
import { runSelftest } from "./selftest"
import { sampleCards, setup, spotCheckFile } from "./setup"
import { formatStatus, MARKERS, readStatus } from "./status"
import { libraryList, libraryShow, taskCheck, taskExport, taskResult, taskRevise } from "./taskcmds"
import { loadType, typeIds } from "./types"
import { Blocked } from "./util"

/** Exit codes: 0 ok, 1 process failure, 2 blocked (something is missing), 3 the task could not be finished, 4 waiting for the operator's yes. */
export const EXIT = { ok: 0, failure: 1, blocked: 2, stopped: 3, awaiting: 4 } as const

const HELP = `zeericks1: give it a task type, get back what to submit

  zeericks1 setup [--yes] [--type T]                  once: list, ask, fetch, ingest, smoke-test
  zeericks1 make [TYPE] [--topic TEXT] [--brief-unchanged]
                                                      author one task into submit/<task-id>/ with CHECK.md
  zeericks1 types                                     the task types this studio knows
  zeericks1 task resume TASK                          continue a stopped task with a fresh budget
  zeericks1 task check TASK                           rerun the checks after a tasker's edit
  zeericks1 task result TASK --file F [--state S --by NAME] [--lesson TEXT]
  zeericks1 task revise TASK                          repair from the recorded result
  zeericks1 task export TASK --out dist/TASK.zip      zip the exported folder
  zeericks1 library list | show TASK                  tasks made so far
  zeericks1 init [DIR]                                create a workspace (never overwrites)
  zeericks1 doctor [--type T] | status
  zeericks1 selftest freecad|jev|research|make|all
  zeericks1 books add FILE [--domain D] | convert | list
  zeericks1 research ingest | cards | query | check | spot-check
  zeericks1 research serve                            stdio MCP server for the library

Workspace is the current directory, or ZEERICKS1_WORKSPACE. Config: zeericks1.json there, or ZEERICKS1_CONFIG.
Exit codes: 0 ok, 1 failure, 2 blocked (something is missing), 3 not finished, 4 awaiting your yes.
`

const SWITCHES = ["rules", "json", "cards", "yes", "brief-unchanged"]

function flags(args: string[]) {
  const f: Record<string, string | boolean> = {}
  const rest: string[] = []
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!
    if (a.startsWith("--")) {
      const k = a.slice(2)
      const next = args[i + 1]
      if (next !== undefined && !next.startsWith("--") && !SWITCHES.includes(k)) {
        f[k] = next
        i++
      } else f[k] = true
    } else rest.push(a)
  }
  return { f, rest }
}

const text = (f: Record<string, string | boolean>, k: string) => (typeof f[k] === "string" ? (f[k] as string) : undefined)

const out = (s = "") => process.stdout.write(s + "\n")

function report(o: MakeOutcome): number {
  if (o.kind === "exported") {
    out(`\n${o.fixture ? "FIXTURE RUN, NOT UPLOADABLE: " : "ready: "}${o.dir}`)
    out(`model calls this run: ${o.calls}`)
    out("Next: README.txt in that folder says what goes on which screen. Verify and Run are yours to press.")
    return EXIT.ok
  }
  if (o.kind === "blocked") {
    out("\nBlocked. No package was produced. Missing:")
    o.missing.forEach((m) => out(`  - ${m}`))
    if (o.id) out(`Task state: work/${o.id} (continue with: zeericks1 task resume ${o.id})`)
    return EXIT.blocked
  }
  out(`\nNot finished: ${o.message}`)
  out(`See work/${o.id}/CHECK.md. Continue with: zeericks1 task resume ${o.id}`)
  return EXIT.stopped
}

async function doctor(config: Config, typeName: string) {
  const type = loadType(typeName)
  out(`workspace   ${config.workspace}`)
  out(`type        ${type.id}`)
  if (await dockerAvailable()) out(`box         ${(await digestProblem(type, dockerBox(type))) ?? `image ${type.image}`}`)
  else out("box         FAIL Docker is not reachable")
  out(`jev         ${jevKey(config) ? "key present" : `${config.jev.api_key_env} not set (second opinions are skipped)`}; model ${config.jev.model}`)
  try {
    const store = makeStore(config)
    out(`library     store ${store.kind}; ${await store.count("chunks")} passages, ${await store.count("rules")} rule cards; standards: ${standardsIn(config, type.domains).map((s) => s.doc_id).join(", ") || "NONE"}`)
  } catch (e) {
    out(`library     unreachable: ${(e as Error).message}`)
  }
  try {
    out(`model       ${appModel(config).model} through your ZeeRicks1 sign-in (checked on first use)`)
  } catch (e) {
    out(`model       unavailable: ${(e as Error).message}`)
  }
  const l = config.limits
  out(`budget      ${l.agent_steps} steps, then up to ${l.max_repairs} repairs of ${l.repair_steps}; at most ${l.max_model_calls} model calls and ${l.max_minutes} minutes`)
  out("")
  out(formatStatus(readStatus(config)))
  out("")
  const missing = await prerequisites(await buildDeps(config), type)
  if (missing.length) {
    out(`make ${type.id} would refuse to start:`)
    missing.forEach((m) => out(`  - ${m}`))
  } else out(`make ${type.id} has everything it needs.`)
}

export async function main(argv: string[], env = process.env): Promise<number> {
  const [cmd, ...rest0] = argv
  if (!cmd || cmd === "help" || cmd === "--help" || cmd === "-h") {
    out(HELP)
    return EXIT.ok
  }
  const loaded = loadConfig(process.cwd(), env)
  // --domain picks which set of books a books or research command works on.
  const at = argv.indexOf("--domain")
  const config = at > 0 && argv[at + 1] ? { ...loaded, domain: argv[at + 1]! } : loaded
  const manifestOf = (f: Record<string, string | boolean>) => resolve(text(f, "manifest") ?? join(config.workspace, "sources.json"))
  const log = (s: string) => out(s)

  try {
    if (cmd === "init") {
      const r = initWorkspace(rest0[0] ?? ".")
      out(`workspace ${r.root}`)
      r.made.forEach((f) => out(`  created ${f}`))
      r.kept.forEach((f) => out(`  kept    ${f} (already exists)`))
      out("Next: zeericks1 setup")
      return EXIT.ok
    }
    if (cmd === "setup") {
      const { f } = flags(rest0)
      const r = await setup({ config, yes: f.yes === true, types: text(f, "type")?.split(","), log })
      return r === "ok" ? EXIT.ok : r === "declined" ? EXIT.awaiting : EXIT.blocked
    }
    if (cmd === "types") {
      for (const id of typeIds()) out(`${id.padEnd(16)} ${loadType(id).title}`)
      return EXIT.ok
    }
    if (cmd === "doctor") return (await doctor(config, text(flags(rest0).f, "type") ?? "cad-freecad"), EXIT.ok)
    if (cmd === "status") {
      out(formatStatus(readStatus(config)))
      return EXIT.ok
    }
    if (cmd === "mcp") return (await serveMcp(config), EXIT.ok)
    if (cmd === "desk") {
      const { f, rest: pos } = flags(rest0)
      if (pos[0] !== "serve" || !pos[1] || !text(f, "type")) throw new Error("usage: zeericks1 desk serve TASKDIR --type T")
      const type = loadType(text(f, "type")!)
      // The tasker searches only the books of its type's domain.
      const scoped = { ...config, domain: type.domains[0] ?? config.domain }
      let tools: ResearchTools | undefined
      try {
        tools = new ResearchTools(scoped, makeStore(scoped), makeEmbedder(scoped))
      } catch {
        tools = undefined
      }
      await serveDesk({ config: scoped, type, taskRoot: resolve(pos[1]), box: dockerBox(type), tools, jev: makeJev(config) })
      return EXIT.ok
    }
    if (cmd === "selftest") {
      const which = rest0[0]
      const names = which === "all" ? (["freecad", "jev", "research", "make"] as const) : MARKERS.includes(which as never) ? [which as (typeof MARKERS)[number]] : []
      if (!names.length) {
        out("usage: zeericks1 selftest freecad|jev|research|make|all")
        return EXIT.failure
      }
      let worst = 0
      for (const n of names) {
        out(`selftest ${n}`)
        const r = await runSelftest(n, config)
        r.lines.forEach((l) => out(l))
        out(`=> ${n}: ${r.state}  ${r.detail}\n`)
        if (r.state === "failed") worst = 1
      }
      return worst
    }
    if (cmd === "books") {
      const [sub, ...rest] = rest0
      const { f, rest: pos } = flags(rest)
      const manifestPath = manifestOf(f)
      const domain = text(f, "domain")
      const only = text(f, "only")?.split(",")
      if (sub === "add") {
        if (!pos[0]) throw new Error("usage: zeericks1 books add FILE-OR-FOLDER [--domain D]")
        const r = addBooks({ config, manifestPath, from: pos[0], domain })
        for (const b of r.added) out(`added ${b.doc_id} (domain ${b.domain}): ${b.path}`)
        out(r.added.length ? `Now edit title, authors, publisher, edition, date, authority and language in ${manifestPath}, then: zeericks1 books convert` : "nothing new to add")
        return EXIT.ok
      }
      if (sub === "convert") {
        const results = await convertBooks({ config, manifestPath, domain, only, log })
        for (const r of results) out(`${r.ok ? "ok  " : "FAIL"} ${r.doc_id}  ${r.detail}`)
        return results.every((r) => r.ok) ? EXIT.ok : EXIT.failure
      }
      if (sub === "list") {
        for (const b of listBooks(config, manifestPath)) out(`${b.doc_id.padEnd(24)} ${b.domain.padEnd(8)} ${b.edition.padEnd(24)} ${b.language}  converted: ${b.converted}  indexed: ${b.indexed}`)
        return EXIT.ok
      }
      throw new Error("usage: zeericks1 books add|convert|list")
    }
    if (cmd === "research") {
      const [sub, ...rest] = rest0
      const { f, rest: pos } = flags(rest)
      if (sub === "ingest") {
        // Rules are normally read per topic when needed; --cards reads every passage now, which takes hours for books.
        const generator = f.cards === true ? makeGenerator(config) : undefined
        const r = await ingest({ config, manifestPath: manifestOf(f), store: makeStore(config), embedder: makeEmbedder(config), generator, only: text(f, "only")?.split(","), log })
        out(JSON.stringify(r, null, 2))
        return EXIT.ok
      }
      if (sub === "cards") {
        const tools = new ResearchTools(config, makeStore(config), makeEmbedder(config))
        const topic = text(f, "topic")
        const subjects = topic ? [topic] : topicsFor(config.domain)
        if (!subjects.length) throw new Error(`domain ${config.domain} has no built-in subjects; give --topic TEXT`)
        await tools.store.ensure(tools.embedder.dim)
        const r = await ruleReader(config, tools, makeGenerator(config))(subjects, log)
        out(`${r.read} passage(s) read now, ${r.reused} read before; ${r.cards} card(s), ${r.needing_check} need a page check`)
        r.failed.forEach((x) => out(`  failed: ${x}`))
        return r.failed.length ? EXIT.failure : EXIT.ok
      }
      if (sub === "query") {
        const tools = new ResearchTools(config, makeStore(config), makeEmbedder(config))
        const query = pos.join(" ")
        const input = { query, edition: text(f, "edition") }
        out(JSON.stringify(f.rules ? await tools.rule_search(input) : await tools.research_search(input), null, 2))
        return EXIT.ok
      }
      if (sub === "serve") return (await serveMcp(config), EXIT.ok)
      if (sub === "check") {
        if (!pos[0]) throw new Error("usage: zeericks1 research check ID")
        markChecked(config, pos[0])
        out(`recorded: ${pos[0]} checked against its page`)
        return EXIT.ok
      }
      if (sub === "spot-check") {
        if (f.record !== undefined) {
          const checked = Number(f.record)
          const errors = Number(pos[0])
          if (!Number.isInteger(checked) || !Number.isInteger(errors) || errors > checked) throw new Error("usage: zeericks1 research spot-check --record CHECKED ERRORS [--model NAME]")
          mkdirSync(join(config.workspace, "index"), { recursive: true })
          const model = text(f, "model")
          writeFileSync(spotCheckFile(config), JSON.stringify({ checked, errors, at: new Date().toISOString(), by: model ?? "operator", kind: model ? "model" : "person" }, null, 2))
          out(`recorded ${errors}/${checked} wrong`)
          return EXIT.ok
        }
        const cards = await sampleCards(config)
        out(`Open ${spotCheckSheet(config, cards)} to see each card beside its page, then: zeericks1 research spot-check --record CHECKED ERRORS\n`)
        for (const c of cards) out(`${c.id}  ${c.source_id} ${c.edition} ${c.locator}\n  ${c.rule_text}\n  limit ${JSON.stringify(c.limit)}  ${c.needs_page_check ? "[flagged]" : ""}\n`)
        return EXIT.ok
      }
      throw new Error("usage: zeericks1 research ingest|cards|query|check|spot-check")
    }
    if (cmd === "make") {
      const { f, rest: pos } = flags(rest0)
      // "make cad-freecad", "make --type cad", or the older "make a task about X".
      let type = text(f, "type")
      let topic = text(f, "topic")
      if (pos[0] === "a" && pos[1] === "task") topic = topic ?? (pos[2] === "about" || pos[2] === "on" ? pos.slice(3).join(" ") : pos.slice(2).join(" "))
      else if (pos.length) {
        type = type ?? pos[0]
        if (pos.length > 1) throw new Error(`unexpected words: ${pos.slice(1).join(" ")} (use --topic "...")`)
      }
      if (type) loadType(type)
      const deps = await buildDeps(config)
      return report(await make({ deps, type, topic: topic || undefined, briefConfirmed: f["brief-unchanged"] === true, log }))
    }
    if (cmd === "library") {
      const [sub, id] = rest0
      if (sub === "list") {
        const rows = libraryList(config)
        rows.forEach((r) => out(r))
        if (!rows.length) out("no tasks yet")
        return EXIT.ok
      }
      if (sub === "show" && id) {
        out(libraryShow(config, id))
        return EXIT.ok
      }
      throw new Error("usage: zeericks1 library list | show TASK")
    }
    if (cmd === "task") {
      const [sub, ...rest] = rest0
      const { f, rest: pos } = flags(rest)
      const id = pos[0]
      if (!id) throw new Error("usage: zeericks1 task resume|check|result|revise|export TASK")
      if (sub === "result") {
        const file = text(f, "file")
        if (!file) throw new Error("usage: zeericks1 task result TASK --file FILE [--state S --by NAME] [--lesson TEXT]")
        taskResult(config, id, resolve(file), { state: text(f, "state"), by: text(f, "by"), lesson: text(f, "lesson") }).forEach((l) => out(l))
        return EXIT.ok
      }
      if (sub === "export") {
        const to = text(f, "out")
        if (!to) throw new Error("usage: zeericks1 task export TASK --out dist/TASK.zip")
        out(taskExport(config, id, to))
        return EXIT.ok
      }
      const deps = await buildDeps(config)
      if (sub === "resume") return report(await make({ deps, resume: id, log }))
      if (sub === "revise") return report(await taskRevise(deps, id, log))
      if (sub === "check") {
        const r = await taskCheck(deps, id, log)
        r.lines.forEach((l) => out(l))
        out(r.ok ? "check: passed locally (the platform's Verify still decides)" : "check: FAILED, do not upload")
        return r.ok ? EXIT.ok : EXIT.stopped
      }
      throw new Error("usage: zeericks1 task resume|check|result|revise|export TASK")
    }
    out(`unknown command: ${cmd}\n`)
    out(HELP)
    return EXIT.failure
  } catch (e) {
    if (e instanceof Blocked) {
      out(e.message)
      return EXIT.blocked
    }
    process.stderr.write(`error: ${(e as Error).message}\n`)
    return EXIT.failure
  }
}

if (import.meta.main) process.exit(await main(process.argv.slice(2)))
