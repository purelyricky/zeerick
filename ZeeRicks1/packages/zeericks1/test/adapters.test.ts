import { describe, expect, test } from "bun:test"
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { defaults } from "../src/config"
import { dockerRunArgs, localRunner, resolveRunner, RunnerUnavailable } from "../src/freecad/runner"
import { makeJev, TypeSafeJev, UnavailableJev, validateAnswer } from "../src/jev/adapter"

const tmp = () => mkdtempSync(join(tmpdir(), "zr1-a-"))
const cfg = () => defaults(tmp())

/** Jev answers below are hand-written FIXTURES that follow the OpenAPI schema read from api.typesafe.ai on 2026-11-25. */
const ok = (answers: Record<string, unknown>) => Response.json({ model: "jev-1.14.0", answers, usage: { input_tokens: 1, output_tokens: 1 } })
const noulFixture = (p: number) => ({ type: "noul", noul: p })

describe("Jev adapter (hand-written FIXTURE responses)", () => {
  test("fixture: without a key every call reports a skip, never an answer", async () => {
    const j = makeJev(cfg(), { env: {} })
    expect(j).toBeInstanceOf(UnavailableJev)
    const r = await j.noul("x", "x?")
    expect(r).toEqual({ ok: false, skipped: true, reason: "TYPESAFE_API_KEY not set" })
    expect((await j.rank("q", [{ id: "a", text: "t" }])).ok).toBe(false)
  })

  test("fixture: sends the documented request shape and maps the documented choice answer", async () => {
    let seen: { url: string; headers: Record<string, string>; body: any } | undefined
    const fetchFixture = async (url: string, init: RequestInit) => {
      seen = { url, headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) }
      return ok({ q: { type: "choice", choice: "technical", confidence: 1, probabilities: { billing: 0, technical: 1, sales: 0 } } })
    }
    const j = new TypeSafeJev(cfg(), { fetch: fetchFixture as never, env: { TYPESAFE_API_KEY: "k" }, noCache: true })
    const r = await j.choice("ticket", "Which team", { billing: "Payment", technical: "Bugs", sales: "Pricing" })
    expect(seen!.url).toBe("https://api.typesafe.ai/v1/systemone")
    expect(seen!.headers.Authorization).toBe("Bearer k")
    expect(seen!.body).toEqual({ state: "ticket", model: "jev-latest", questions: { q: { type: "choice", instructions: "Which team", criteria: { billing: "Payment", technical: "Bugs", sales: "Pricing" } } } })
    expect(r).toMatchObject({ ok: true, choice: "technical", model: "jev-1.14.0", cached: false })
  })

  test("fixture: out-of-range and unknown-key answers are rejected as schema violations, not trusted", () => {
    expect(() => validateAnswer("a", { type: "noul", instructions: "x" }, { type: "noul", noul: 1.4 })).toThrow(/out of \[0,1\]/)
    expect(() => validateAnswer("a", { type: "choice", instructions: "x", criteria: { a: "", b: "" } }, { type: "choice", choice: "c", confidence: 1, probabilities: { a: 1 } })).toThrow(/unknown option/)
    expect(() => validateAnswer("a", { type: "score", instructions: "x", criteria: ["l", "m", "h"] }, { type: "score", score: 2.5, confidence: 1, probabilities: { "0": 0, "1": 0, "2": 1 } })).toThrow(/out of range/)
    expect(() => validateAnswer("a", { type: "noul", instructions: "x" }, { type: "choice" })).toThrow(/expected noul/)
    expect(validateAnswer("a", { type: "score", instructions: "x", criteria: ["l", "m", "h"] }, { type: "score", score: 0.59, confidence: 0.38, probabilities: { "0": 0.41, "1": 0.59, "2": 0 } })).toMatchObject({ score: 0.59 })
  })

  test("fixture: a schema-violating response becomes a skip with the reason", async () => {
    const j = new TypeSafeJev(cfg(), { fetch: (async () => ok({ q: noulFixture(7) })) as never, env: { TYPESAFE_API_KEY: "k" }, noCache: true })
    const r = await j.noul("s", "s?")
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toContain("schema")
  })

  test("fixture: retries 429 and 5xx, then succeeds; gives up with a reason after three tries", async () => {
    let n = 0
    const flaky = async () => (++n < 3 ? new Response("busy", { status: n === 1 ? 429 : 503 }) : ok({ q: noulFixture(0.9) }))
    const j = new TypeSafeJev(cfg(), { fetch: flaky as never, env: { TYPESAFE_API_KEY: "k" }, noCache: true, sleep: async () => {} })
    expect(await j.noul("s", "s?")).toMatchObject({ ok: true, noul: 0.9 })
    expect(n).toBe(3)
    const dead = new TypeSafeJev(cfg(), { fetch: (async () => new Response("x", { status: 500 })) as never, env: { TYPESAFE_API_KEY: "k" }, noCache: true, sleep: async () => {} })
    const r = await dead.noul("s", "s?")
    expect(r.ok === false && r.reason).toContain("unavailable after retries")
  })

  test("fixture: a 400 is not retried and reports the server's detail", async () => {
    let n = 0
    const j = new TypeSafeJev(cfg(), { fetch: (async () => (n++, new Response('{"detail":"bad"}', { status: 400 }))) as never, env: { TYPESAFE_API_KEY: "k" }, noCache: true })
    const r = await j.noul("s", "s?")
    expect(n).toBe(1)
    expect(r.ok === false && r.reason).toContain("HTTP 400")
  })

  test("fixture: decisions are cached on disk by input hash, so a repeat costs no request", async () => {
    let n = 0
    const c = cfg()
    const j = new TypeSafeJev(c, { fetch: (async () => (n++, ok({ q: noulFixture(0.2) }))) as never, env: { TYPESAFE_API_KEY: "k" } })
    expect(await j.noul("same", "same?")).toMatchObject({ cached: false })
    expect(await j.noul("same", "same?")).toMatchObject({ cached: true, noul: 0.2 })
    expect(n).toBe(1)
  })

  test("fixture: rank asks one noul per candidate, batches, and sorts descending", async () => {
    const bodies: any[] = []
    const fetchFixture = async (_u: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body))
      bodies.push(body)
      return ok(Object.fromEntries(Object.keys(body.questions).map((id, i) => [id, noulFixture(((i * 7) % 10) / 10)])))
    }
    const j = new TypeSafeJev(cfg(), { fetch: fetchFixture as never, env: { TYPESAFE_API_KEY: "k" }, noCache: true })
    const cands = Array.from({ length: 25 }, (_, i) => ({ id: `c${i}`, text: `text ${i}` }))
    const r = await j.rank("query", cands)
    expect(bodies).toHaveLength(2)
    expect(Object.keys(bodies[0].questions)).toHaveLength(20)
    expect(r.ok && r.ranked).toHaveLength(25)
    if (r.ok) expect(r.ranked.map((x) => x.p)).toEqual([...r.ranked.map((x) => x.p)].sort((a, b) => b - a))
  })
})

describe("FreeCAD runner plumbing (Python stands in for freecadcmd: no FreeCAD, no geometry)", () => {
  const setup = () => {
    const dir = tmp()
    mkdirSync(join(dir, "src"), { recursive: true })
    return { dir, config: { ...defaults(dir), freecad_runner: "local" as const, freecadcmd_path: "python" } }
  }

  test("stand-in: runs the script with cwd = workdir, argv from the argument array and ZR_ARGS and env passed through", async () => {
    const { dir, config } = setup()
    writeFileSync(join(dir, "src", "s.py"), "import os, sys, json\nprint(json.dumps([os.path.basename(os.getcwd()) == os.path.basename(r'%s'), sys.argv[1:], json.loads(os.environ['ZR_ARGS']), os.environ.get('EXTRA')]))\n".replace("%s", dir.replaceAll("\\", "/")))
    const r = await localRunner(config).run({ script: join(dir, "src", "s.py"), args: ["a b", "--x=1; echo no"], timeoutS: 30, workdir: dir, env: { EXTRA: "yes" } })
    expect(r.ok).toBe(true)
    expect(JSON.parse(r.stdout)).toEqual([true, ["a b", "--x=1; echo no"], ["a b", "--x=1; echo no"], "yes"])
  })

  test("stand-in: a script path relative to the workdir is found even when the process cwd is elsewhere", async () => {
    const { dir, config } = setup()
    writeFileSync(join(dir, "src", "rel.py"), "print('ran')\n")
    expect(process.cwd()).not.toBe(dir)
    const r = await localRunner(config).run({ script: "src/rel.py", args: [], timeoutS: 30, workdir: dir })
    expect(r).toMatchObject({ ok: true, stdout: expect.stringContaining("ran") })
    await expect(localRunner(config).run({ script: "../escape.py", args: [], timeoutS: 5, workdir: dir })).rejects.toThrow(/outside workdir/)
  })

  test("stand-in: a script that overruns its timeout is killed and reported as timed out", async () => {
    const { dir, config } = setup()
    writeFileSync(join(dir, "src", "slow.py"), "import time\ntime.sleep(30)\n")
    const t0 = Date.now()
    const r = await localRunner(config).run({ script: join(dir, "src", "slow.py"), args: [], timeoutS: 1, workdir: dir })
    expect(r.timedOut).toBe(true)
    expect(r.ok).toBe(false)
    expect(Date.now() - t0).toBeLessThan(15000)
  })

  test("stand-in: a failing script is not ok and keeps its exit code and stderr; huge output is bounded", async () => {
    const { dir, config } = setup()
    writeFileSync(join(dir, "src", "bad.py"), "import sys\nsys.stdout.write('x' * 1000000)\nsys.stderr.write('boom')\nsys.exit(7)\n")
    const r = await localRunner(config).run({ script: join(dir, "src", "bad.py"), args: [], timeoutS: 30, workdir: dir })
    expect(r).toMatchObject({ ok: false, exitCode: 7, truncated: true })
    expect(r.stderr).toContain("boom")
    expect(r.stdout.length).toBeLessThan(250_000)
  })

  test("a script outside the workdir is refused before anything runs", async () => {
    const { dir, config } = setup()
    const other = tmp()
    writeFileSync(join(other, "s.py"), "print(1)\n")
    await expect(localRunner(config).run({ script: join(other, "s.py"), args: [], timeoutS: 5, workdir: dir })).rejects.toThrow(/outside workdir/)
  })

  test("docker run arguments: offline, capped, entrypoint overridden, args as an array, env names forwarded", () => {
    const args = dockerRunArgs("img:tag", { script: "/w/src/gold.py", args: ["gate/gold", "a; rm -rf /"], timeoutS: 1, workdir: "/w", env: { ZR_OUT: "o", ZR_RULES: "r" } }, "zr1-x", "src/gold.py")
    expect(args.slice(0, 5)).toEqual(["run", "--rm", "--name", "zr1-x", "--network"])
    expect(args).toContain("none")
    expect(args.slice(args.indexOf("--memory"), args.indexOf("--memory") + 2)).toEqual(["--memory", "4g"])
    expect(args.slice(args.indexOf("--entrypoint"), args.indexOf("--entrypoint") + 2)).toEqual(["--entrypoint", "freecadcmd"])
    expect(args.slice(-3)).toEqual(["/work/src/gold.py", "gate/gold", "a; rm -rf /"])
    expect(args.filter((a, i) => args[i - 1] === "-e")).toEqual(["ZR_ARGS", "HOME=/tmp", "ZR_OUT", "ZR_RULES"])
  })

  test("runner selection: an explicit setting that cannot be met stops with the install message", async () => {
    const c = { ...defaults(tmp()), freecad_runner: "local" as const, freecadcmd_path: "definitely-not-freecadcmd" }
    await expect(resolveRunner(c)).rejects.toBeInstanceOf(RunnerUnavailable)
    await expect(resolveRunner(c)).rejects.toThrow(/install Docker Desktop/)
  })
})
