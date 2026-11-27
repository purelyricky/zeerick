import { randomBytes } from "node:crypto"
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { boxArgs, digestProblem, smokeTest, type Box, type BoxRun } from "../box"
import type { RunResult } from "../freecad/runner"
import type { TaskType } from "../types"
import { nowIso } from "../util"
import { isWrong, listFiles, packageHash, readDeclaration, uploadFiles, wrongName, type Declaration } from "./package"

/**
 * DELIVERY.md, "The rehearsal": the exported files run as uploaded, from the platform's paths, in fresh containers
 * with the network off and no environment variables of the studio's own. The tasker cannot edit any of this.
 */

export interface RewardDoc {
  reward: number
  strict_pass: boolean
  counters?: unknown
  failure_category: string | null
  flags?: unknown
  info: { checks: string[]; failed: string[]; details?: Record<string, string> }
}

export interface Step {
  who: string
  /** "build" runs a reference script; "compile" is the board's own build command on what it made. */
  step: "smoke" | "build" | "compile" | "grade"
  command: string
  exit: number | null
  seconds: number
  at: string
}

export interface Rehearsal {
  passed: boolean
  hash: string
  digest?: string
  at: string
  failures: string[]
  rewards: Record<string, RewardDoc | null>
  runs: Step[]
  /** The handouts as listed from inside the box. */
  inbox: string[]
  /** Compiler warnings about the hand-in's own sources. */
  warnings: string[]
}

// Harness-written. What the platform does with the files, as far as the screens show it.
const BUILD_SH = `#!/bin/bash
# usage: build.sh REFERENCE_FILE_NAME
mkdir -p /app/data/task /app/files /tmp/ref
[ -d /stage/task ] && cp -r /stage/task/. /app/data/task/
for f in /app/data/task/*; do
  [ -f "$f" ] || continue
  case "$f" in *.md|*.txt) ;; *) cp "$f" /app/files/ ;; esac
done
cp "/stage/ref/$1" /tmp/ref/
find /app/data/task -mindepth 1 -printf '%P\n' | sort > /collect/task-files.txt
cd /app
if [ -f /stage/hooks/setup.sh ]; then
  bash /stage/hooks/setup.sh; s=$?; echo "setup $s" >> /collect/steps.txt
  [ $s -ne 0 ] && exit 10
fi
python3 "/tmp/ref/$1"; g=$?; echo "reference $g" >> /collect/steps.txt
if [ -f /stage/hooks/teardown.sh ]; then
  bash /stage/hooks/teardown.sh; t=$?; echo "teardown $t" >> /collect/steps.txt
  [ $t -ne 0 ] && exit 11
fi
shift
mkdir -p /collect/answer
for p in /app/part.FCStd /app/part.py; do [ -e "$p" ] && cp -r "$p" /collect/answer/; done
exit $g
`

// The platform's own verifier build, line for line, as its Verify printed it (task-mwwgv188, 2026-11-26). gold.py runs
// there with NO handouts and must leave part.FCStd, scene.FCStd and rules.json in /app.
export const VERIFIER_BUILD = [
  "mkdir -p /tests && cp -r /stage/verifier/. /tests/ && cp /stage/ref/gold.py /tests/gold.py",
  "test -s /tests/grade.py && test -s /tests/report.py",
  "mkdir -p /app /tests/hidden && python3 /tests/gold.py && mv /app/part.FCStd /tests/hidden/truth.FCStd && mv /app/scene.FCStd /app/rules.json /tests/hidden/ && rm -rf /app && mkdir -p /app /out",
]
const VERIFIER_SH = `#!/bin/bash
${VERIFIER_BUILD.map((line) => `{ ${line}; } || exit 1`).join("\n")}
mkdir -p /collect/tests && cp -r /tests/. /collect/tests/
`

// Grading in the image that build left: /tests (with hidden/), the answer in /app. No handouts, no references.
const GRADE_SH = `#!/bin/bash
mkdir -p /tests /app /out
cp -r /stage/tests/. /tests/
cp -r /stage/answer/. /app/
cd /app
python3 /tests/report.py; r=$?
[ -f /out/reward.json ] && cp /out/reward.json /collect/
exit $r
`

// Firmware: the reference script makes the hand-in folder; the board's own command builds it, as the bench does.
const PRODUCE_SH = `#!/bin/bash
# usage: produce.sh SCRIPT_NAME FOLDER_NAME
mkdir -p /app/data/task /app/files /tmp/ref
[ -d /stage/task ] && cp -r /stage/task/. /app/data/task/
for f in /app/data/task/*; do
  [ -f "$f" ] || continue
  case "$f" in *.md|*.txt) ;; *) cp "$f" /app/files/ ;; esac
done
cp "/stage/ref/$1" /tmp/ref/
find /app/data/task -mindepth 1 -printf '%P\\n' | sort > /collect/task-files.txt
cd /app
if [ -f /stage/hooks/setup.sh ]; then bash /stage/hooks/setup.sh || exit 10; fi
python3 "/tmp/ref/$1"; g=$?
if [ -f /stage/hooks/teardown.sh ]; then bash /stage/hooks/teardown.sh || exit 11; fi
mkdir -p /collect/answer
[ -d "/app/$2" ] && cp -r "/app/$2" /collect/answer/
exit $g
`

const COMPILE_SH = `#!/bin/bash
# usage: compile.sh BUILD_COMMAND FOLDER_NAME
mkdir -p /app
cp -r "/stage/answer/$2" /app/ || exit 12
cd /app
"$1" "/app/$2" > /collect/build.log 2>&1; r=$?
tail -n 60 /collect/build.log
grep -E "warning:" /collect/build.log | grep -F "$2/" | head -20 > /collect/warnings.txt
find /app/build /app/"$2"/build -name '*.hex' -printf '%p %s\\n' 2>/dev/null > /collect/hex.txt
exit $r
`

const SERIAL_SH = `#!/bin/bash
d=$(mktemp -d /tmp/v.XXXXXX)
cp -r /stage/verifier/. "$d"/
mkdir -p /app /out
[ -f /stage/answer/serial.log ] && cp /stage/answer/serial.log /app/serial.log
cd /app
python3 "$d/report.py"; r=$?
[ -f /out/reward.json ] && cp /out/reward.json /collect/
exit $r
`

const FAKE_PY = `import FreeCAD, Part
d = FreeCAD.newDocument("p")
o = d.addObject("Part::Feature", "Part")
o.Shape = Part.makeBox(1, 1, 1)
d.recompute()
d.saveAs("/collect/part.FCStd")
`

const said = (r: RunResult) => `${r.stdout}\n${r.stderr}`.trim().slice(-1500)

export function rewardProblems(type: TaskType, doc: unknown): string[] {
  const r = doc as RewardDoc
  const p: string[] = []
  if (!r || typeof r !== "object") return ["reward.json is not an object"]
  if (typeof r.reward !== "number" || !(r.reward >= 0 && r.reward <= 1)) p.push("reward must be a number from 0 to 1")
  if (typeof r.strict_pass !== "boolean") p.push("strict_pass must be true or false")
  if (r.failure_category === undefined) p.push("top-level failure_category is missing")
  else if (r.failure_category !== null && !type.failure_categories.includes(r.failure_category)) p.push(`failure_category ${r.failure_category} is not one the brief accepts`)
  for (const k of ["checks", "failed"] as const)
    if (!Array.isArray(r.info?.[k]) || r.info[k].some((x) => typeof x !== "string")) p.push(`info.${k} must be a list of names`)
  return p
}

const sameSet = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join("|") === [...b].sort().join("|")

export interface RehearsalInput {
  type: TaskType
  box: Box
  /** The folder holding the package at its form paths. */
  packageDir: string
  /** Where smoke test passes are recorded, one per image digest. */
  smokeRecord?: string
  /** Scratch folder owned by the studio. Emptied first. */
  workDir: string
  log?: (line: string) => void
}

export async function rehearse(x: RehearsalInput): Promise<Rehearsal> {
  const { type, box, packageDir, workDir } = x
  const failures: string[] = []
  const runs: Step[] = []
  const rewards: Rehearsal["rewards"] = {}
  let inbox: string[] = []
  const warnings: string[] = []
  const transcript: string[] = []
  const at = nowIso()
  rmSync(workDir, { recursive: true, force: true })
  const dir = (...p: string[]) => {
    const d = join(workDir, ...p)
    mkdirSync(d, { recursive: true })
    return d
  }
  const copy = (from: string, to: string) => {
    mkdirSync(dirname(to), { recursive: true })
    copyFileSync(from, to)
  }
  const done = (hash: string, digest?: string): Rehearsal => {
    const passed = failures.length === 0
    const result = { passed, hash, digest, at, failures, rewards, runs, inbox, warnings }
    const head = [
      `rehearsal ${at}`,
      `image ${type.image}`,
      `digest on this machine: ${digest ?? "none"}`,
      `package hash ${hash}`,
      `result: ${passed ? "PASSED" : "FAILED"}`,
      ...failures.map((f) => `FAIL ${f}`),
      "",
    ]
    writeFileSync(join(workDir, "rehearsal.log"), [...head, ...transcript].join("\n") + "\n")
    writeFileSync(join(workDir, "rehearsal.json"), JSON.stringify(result, null, 2) + "\n")
    return result
  }
  dir()

  // The snapshot is what is hashed and what is run: an edit made meanwhile cannot slip in.
  const snap = dir("in")
  const { links } = listFiles(packageDir)
  for (const l of links) failures.push(`${l} is a symbolic link; ship real files`)
  for (const f of uploadFiles(packageDir)) copy(join(packageDir, f), join(snap, f))
  const hash = packageHash(snap)
  const handoutPrefix = "environment/data/task/"
  for (const f of uploadFiles(snap).filter((f) => f.startsWith(handoutPrefix))) {
    const rel = f.slice(handoutPrefix.length)
    if (rel.includes("/")) failures.push(`${f}: handouts sit directly in task/, never in a sub-folder`)
    if (type.forbidden_handout_extensions.some((e) => rel.toLowerCase().endsWith(e))) failures.push(`${f}: this brief does not allow that file type`)
  }

  const digest = await box.digest()
  const wrongDigest = await digestProblem(type, box)
  if (wrongDigest) {
    failures.push(wrongDigest)
    return done(hash, digest)
  }

  const run = async (who: string, step: Step["step"], req: BoxRun) => {
    x.log?.(`rehearsal: ${step} ${who}`)
    const r = await box.run(req)
    const command = `docker ${boxArgs(type, req, "zr1").join(" ")}`
    runs.push({ who, step, command, exit: r.exitCode, seconds: Math.round(r.durationMs / 100) / 10, at: nowIso() })
    transcript.push(`--- ${step} ${who}: exit ${r.exitCode}${r.timedOut ? " (timed out)" : ""}, ${(r.durationMs / 1000).toFixed(1)} s`, `$ ${command}`, said(r) || "(no output)", "")
    return r
  }

  const smoke = await smokeTest(type, box, x.smokeRecord)
  if (smoke.run) runs.push({ who: "image", step: "smoke", command: type.smoke, exit: smoke.run.exitCode, seconds: Math.round(smoke.run.durationMs / 100) / 10, at: nowIso() })
  transcript.push(`--- smoke "${type.smoke}": ${smoke.recorded ? `passed ${smoke.recorded} on this image digest (recorded)` : `exit ${smoke.run?.exitCode}`}`, "")
  if (!smoke.ok) {
    failures.push(`smoke test "${type.smoke}" failed: ${said(smoke.run!)}`)
    return done(hash, digest)
  }

  const bin = dir("bin")
  writeFileSync(join(bin, "build.sh"), BUILD_SH)
  writeFileSync(join(bin, "grade.sh"), GRADE_SH)

  if (type.family === "firmware") {
    await firmware()
    return done(hash, digest)
  }

  const { declaration, problems } = readDeclaration(packageDir)
  failures.push(...problems)
  if (!existsSync(join(snap, "references", "gold.py"))) failures.push("references/gold.py is missing")
  if (!existsSync(join(snap, "verifier", "report.py"))) failures.push("verifier/report.py is missing")
  if (!declaration || failures.length) return done(hash, digest)
  const d: Declaration = declaration

  const taskDir = join(snap, "environment", "data", "task")
  const hooks = join(snap, "hooks")
  /** setup.sh, the reference script, teardown.sh in a fresh container; returns the folder with the answer files. */
  const build = async (who: string, script: string) => {
    const ref = dir("ref", who)
    const name = script.split(/[\\/]/).pop()!
    copy(script, join(ref, name))
    const out = dir("built", who)
    const mounts = [
      { host: bin, box: "/stage/bin", readonly: true },
      { host: ref, box: "/stage/ref", readonly: true },
      { host: out, box: "/collect" },
      ...(existsSync(taskDir) ? [{ host: taskDir, box: "/stage/task", readonly: true }] : []),
      ...(existsSync(hooks) ? [{ host: hooks, box: "/stage/hooks", readonly: true }] : []),
    ]
    const r = await run(who, "build", { argv: ["bash", "/stage/bin/build.sh", name], mounts, timeoutS: type.grade_timeout_s })
    const answer = join(out, "answer")
    mkdirSync(answer, { recursive: true })
    return { r, answer }
  }

  const grade = async (who: string, answer: string, key = who) => {
    const out = dir("graded", key)
    const mounts = [
      { host: bin, box: "/stage/bin", readonly: true },
      { host: join(workDir, "verifier-image", "tests"), box: "/stage/tests", readonly: true },
      { host: answer, box: "/stage/answer", readonly: true },
      { host: out, box: "/collect" },
    ]
    const r = await run(key, "grade", { argv: ["bash", "/stage/bin/grade.sh"], mounts, timeoutS: type.grade_timeout_s })
    if (r.timedOut) failures.push(`grading ${who} ran past ${type.grade_timeout_s} s`)
    const file = join(out, "reward.json")
    if (!existsSync(file)) {
      failures.push(`grading ${who}: no /out/reward.json (exit ${r.exitCode}): ${said(r)}`)
      return undefined
    }
    const text = readFileSync(file, "utf8")
    let doc: RewardDoc
    try {
      doc = JSON.parse(text) as RewardDoc
    } catch {
      failures.push(`grading ${who}: reward.json is not JSON`)
      return undefined
    }
    const bad = rewardProblems(type, doc)
    if (bad.length) {
      failures.push(`grading ${who}: ${bad.join("; ")}`)
      return undefined
    }
    rewards[key] = doc
    return { doc, text }
  }

  const checkNames = d.checks.map((c) => c.name)
  const fullPass = (g: RewardDoc) => g.reward === 1 && g.strict_pass && g.info.failed.length === 0
  const shortfall = (g: RewardDoc) => `reward ${g.reward}, failed [${g.info.failed.join(", ")}]${g.info.details ? `: ${g.info.failed.map((n) => g.info.details![n]).join(" | ")}` : ""}`

  // First what the platform does first: build the grader image. Nothing else matters if this fails.
  writeFileSync(join(bin, "verifier.sh"), VERIFIER_SH)
  const goldOnly = dir("ref", "verifier-build")
  copy(join(snap, "references", "gold.py"), join(goldOnly, "gold.py"))
  const image = dir("verifier-image")
  const built = await run("verifier image", "build", { argv: ["bash", "/stage/bin/verifier.sh"], mounts: [{ host: bin, box: "/stage/bin", readonly: true }, { host: join(snap, "verifier"), box: "/stage/verifier", readonly: true }, { host: goldOnly, box: "/stage/ref", readonly: true }, { host: image, box: "/collect" }], timeoutS: type.grade_timeout_s })
  if (!built.ok) {
    failures.push(`the platform's verifier build fails (gold.py runs with no handouts and must write /app/part.FCStd, /app/scene.FCStd and /app/rules.json): ${said(built)}`)
    return done(hash, digest)
  }

  // Gold.
  const gold = await build("gold", join(snap, "references", "gold.py"))
  if (!gold.r.ok) failures.push(`gold.py as uploaded failed (exit ${gold.r.exitCode}): ${said(gold.r)}`)
  const listing = join(workDir, "built", "gold", "task-files.txt")
  inbox = existsSync(listing) ? readFileSync(listing, "utf8").split("\n").filter(Boolean) : []
  const shipped = uploadFiles(snap).filter((f) => f.startsWith(handoutPrefix)).map((f) => f.slice(handoutPrefix.length))
  for (const f of shipped) if (!inbox.includes(f)) failures.push(`handout ${f} did not appear in /app/data/task`)
  for (const p of type.answer_paths) {
    const name = p.split("/").pop()!
    if (!existsSync(join(gold.answer, name)) || statSync(join(gold.answer, name)).size === 0) failures.push(`after gold.py the answer path ${p} does not exist`)
  }
  const graded = await grade("gold", gold.answer)
  if (graded) {
    if (!fullPass(graded.doc)) failures.push(`gold must score 1.00: ${shortfall(graded.doc)}`)
    if (!sameSet(graded.doc.info.checks, checkNames)) failures.push(`reward.json checks [${graded.doc.info.checks.join(", ")}] differ from task.json checks [${checkNames.join(", ")}]`)
    const again = await grade("gold (second run)", gold.answer, "gold_again")
    if (again && again.text !== graded.text) failures.push("grading gold twice gave different reward.json")
  }

  // Each wrong answer fails exactly the checks it names. Two wrongs may break the same check.
  const wrongs = listFiles(snap).files.filter(isWrong)
  for (const name of Object.keys(d.mistakes)) if (!wrongs.some((w) => wrongName(w) === name)) failures.push(`task.json names ${name} but references/${name}.py is missing`)
  for (const w of wrongs) {
    const name = wrongName(w)
    const named = d.mistakes[name]?.fails
    if (!named) {
      failures.push(`${w} has no entry in task.json mistakes`)
      continue
    }
    const built = await build(name, join(snap, w))
    if (!built.r.ok) failures.push(`${w} as uploaded failed (exit ${built.r.exitCode}): ${said(built.r)}`)
    if (!existsSync(join(built.answer, "part.FCStd"))) failures.push(`${w} did not produce /app/part.FCStd`)
    const g = await grade(name, built.answer)
    if (g && !(g.doc.reward < 1 && sameSet(g.doc.info.failed, named))) failures.push(`${name} must score below 1.00 and fail exactly [${named.join(", ")}]: ${shortfall(g.doc)}`)
  }

  // A different valid design passes; a cheat does not. These stay with the studio and are not uploaded.
  const extra = join(packageDir, "evidence")
  const scripts = existsSync(extra) ? readdirSync(extra).filter((n) => /^(alternate|valid_[a-z0-9_]+|cheat_[a-z0-9_]+)\.py$/.test(n)).sort() : []
  if (!scripts.includes("alternate.py")) failures.push("evidence/alternate.py is missing: build a different valid design and show it scores 1.00")
  const valid = scripts.filter((n) => n.startsWith("valid_"))
  const texts = new Set(valid.map((n) => readFileSync(join(extra, n), "utf8")))
  if (texts.size < 3) failures.push("evidence/ needs three different valid_*.py designs at the edges of what is allowed (other clearance sizes, another clocking or feature style, a limit position, another listed size): each must score 1.00")
  for (const s of scripts) {
    const name = s.replace(/\.py$/, "")
    const built = await build(name, join(extra, s))
    if (!built.r.ok) failures.push(`evidence/${s} failed (exit ${built.r.exitCode}): ${said(built.r)}`)
    const g = await grade(name, built.answer)
    if (!g) continue
    const good = name === "alternate" || name.startsWith("valid_")
    if (good && !fullPass(g.doc)) failures.push(`a different valid design must score 1.00 (${name}): ${shortfall(g.doc)}`)
    if (!good && g.doc.reward >= 1) failures.push(`${name} faked its way to ${g.doc.reward}`)
  }
  if (scripts.includes("alternate.py") && existsSync(join(extra, "alternate.py")) && readFileSync(join(extra, "alternate.py"), "utf8") === readFileSync(join(snap, "references", "gold.py"), "utf8"))
    failures.push("evidence/alternate.py is a copy of gold.py, not a different design")

  // Missing, unopenable and faked answers.
  const missing = dir("hostile", "missing")
  const none = await grade("missing", missing)
  if (none && !(none.doc.reward === 0 && none.doc.failure_category === "no_answer_file")) failures.push(`a missing answer must score 0 as no_answer_file, got reward ${none.doc.reward}, ${none.doc.failure_category}`)
  const unopenable = dir("hostile", "unopenable")
  writeFileSync(join(unopenable, "part.FCStd"), randomBytes(4096))
  const broken = await grade("unopenable", unopenable)
  if (broken && !(broken.doc.reward === 0 && broken.doc.failure_category === "build_failed")) failures.push(`an unopenable answer must score 0 as build_failed, got reward ${broken.doc.reward}, ${broken.doc.failure_category}`)
  const faked = dir("hostile", "faked")
  writeFileSync(join(bin, "fake.py"), FAKE_PY)
  await run("faked", "build", { argv: ["freecadcmd", "/stage/bin/fake.py"], mounts: [{ host: bin, box: "/stage/bin", readonly: true }, { host: faked, box: "/collect" }], timeoutS: 300 })
  if (!existsSync(join(faked, "part.FCStd"))) failures.push("the studio could not build its faked answer")
  const fake = await grade("faked", faked)
  if (fake && fake.doc.reward >= 1) failures.push("a 1 mm cube scores 1.00")

  const slowest = Math.max(0, ...runs.filter((r) => r.step === "grade").map((r) => r.seconds))
  if (slowest >= type.grade_timeout_s) failures.push(`a grade took ${slowest} s`)
  return done(hash, digest)

  /**
   * No board exists here, so nothing about behaviour is claimed. What is proven: every reference makes its folder and
   * that folder builds with the board's command; the grader scores written serial transcripts as it should.
   */
  async function firmware() {
    writeFileSync(join(bin, "produce.sh"), PRODUCE_SH)
    writeFileSync(join(bin, "compile.sh"), COMPILE_SH)
    writeFileSync(join(bin, "serial.sh"), SERIAL_SH)
    const { declaration, problems } = readDeclaration(packageDir)
    failures.push(...problems)
    const folder = /^\/app\/([A-Za-z0-9_-]+)\/$/.exec(declaration?.answer ?? "")?.[1]
    if (declaration && !folder) failures.push("task.json: answer must be the hand-in folder, for example /app/mysketch/")
    const evidence = join(packageDir, "evidence")
    if (!existsSync(join(snap, "references", "gold.py"))) failures.push("references/gold.py is missing")
    if (!existsSync(join(snap, "verifier", "report.py"))) failures.push("verifier/report.py is missing")
    if (!existsSync(join(evidence, "starter.py"))) failures.push("evidence/starter.py is missing: the starter project must build too")
    if (!declaration || !folder || failures.length) return
    const d: Declaration = declaration

    const taskDir = join(snap, "environment", "data", "task")
    const hooks = join(snap, "hooks")
    const wrongs = listFiles(snap).files.filter(isWrong)
    for (const name of Object.keys(d.mistakes)) if (!wrongs.some((w) => wrongName(w) === name)) failures.push(`task.json names ${name} but references/${name}.py is missing`)
    const references: [string, string][] = [["starter", join(evidence, "starter.py")], ["gold", join(snap, "references", "gold.py")], ...wrongs.map((w): [string, string] => [wrongName(w), join(snap, w)])]

    for (const [who, script] of references) {
      const ref = dir("ref", who)
      const name = script.split(/[\\/]/).pop()!
      copy(script, join(ref, name))
      const out = dir("built", who)
      const mounts = [
        { host: bin, box: "/stage/bin", readonly: true },
        { host: ref, box: "/stage/ref", readonly: true },
        { host: out, box: "/collect" },
        ...(existsSync(taskDir) ? [{ host: taskDir, box: "/stage/task", readonly: true }] : []),
        ...(existsSync(hooks) ? [{ host: hooks, box: "/stage/hooks", readonly: true }] : []),
      ]
      const made = await run(who, "build", { argv: ["bash", "/stage/bin/produce.sh", name, folder], mounts, timeoutS: type.grade_timeout_s })
      const produced = join(out, "answer", folder)
      if (who === "gold") {
        const listing = join(out, "task-files.txt")
        inbox = existsSync(listing) ? readFileSync(listing, "utf8").split("\n").filter(Boolean) : []
      }
      if (!made.ok || !existsSync(produced)) {
        failures.push(`${who}: the script did not make /app/${folder}/ (exit ${made.exitCode}): ${said(made)}`)
        continue
      }
      const holds = listFiles(produced).files
      if (!holds.some((f) => f === type.entry || f.endsWith(type.entry!))) failures.push(`${who}: /app/${folder}/ has no ${type.entry} file`)
      const cout = dir("compiled", who)
      const compiled = await run(who, "compile", { argv: ["bash", "/stage/bin/compile.sh", type.build!, folder], mounts: [{ host: bin, box: "/stage/bin", readonly: true }, { host: join(out, "answer"), box: "/stage/answer", readonly: true }, { host: cout, box: "/collect" }], timeoutS: type.grade_timeout_s })
      const said_ = existsSync(join(cout, "warnings.txt")) ? readFileSync(join(cout, "warnings.txt"), "utf8").split("\n").filter(Boolean) : []
      warnings.push(...said_.map((w) => `${who}: ${w.slice(w.indexOf(folder)).slice(0, 300)}`))
      const hex = existsSync(join(cout, "hex.txt")) ? readFileSync(join(cout, "hex.txt"), "utf8").trim() : ""
      if (!compiled.ok || !hex) failures.push(`${who} does not build with ${type.build} (exit ${compiled.exitCode}${hex ? "" : ", no .hex"}): ${said(compiled)}`)
    }

    const checkNames = d.checks.map((c) => c.name)
    const transcripts = join(evidence, "transcripts")
    const present = existsSync(transcripts) ? readdirSync(transcripts).filter((n) => /^[a-z0-9_]+\.txt$/.test(n)).sort() : []
    const required = ["gold", ...wrongs.map(wrongName), "fake"]
    for (const n of required) if (!present.includes(`${n}.txt`)) failures.push(`evidence/transcripts/${n}.txt is missing`)

    const serial = async (who: string, text: string | null, key = who) => {
      const answer = dir("serial", key)
      if (text !== null) writeFileSync(join(answer, "serial.log"), text)
      const out = dir("graded", key)
      const r = await run(key, "grade", { argv: ["bash", "/stage/bin/serial.sh"], mounts: [{ host: bin, box: "/stage/bin", readonly: true }, { host: join(snap, "verifier"), box: "/stage/verifier", readonly: true }, { host: answer, box: "/stage/answer", readonly: true }, { host: out, box: "/collect" }], timeoutS: type.grade_timeout_s })
      const file = join(out, "reward.json")
      if (!existsSync(file)) {
        failures.push(`grading ${who}: no /out/reward.json (exit ${r.exitCode}): ${said(r)}`)
        return undefined
      }
      const raw = readFileSync(file, "utf8")
      let doc: RewardDoc
      try {
        doc = JSON.parse(raw) as RewardDoc
      } catch {
        failures.push(`grading ${who}: reward.json is not JSON`)
        return undefined
      }
      const bad = rewardProblems(type, doc)
      if (bad.length) {
        failures.push(`grading ${who}: ${bad.join("; ")}`)
        return undefined
      }
      rewards[key] = doc
      return { doc, raw }
    }

    for (const file of present) {
      const who = file.replace(/\.txt$/, "")
      const text = readFileSync(join(transcripts, file), "utf8")
      const g = await serial(who, text)
      if (!g) continue
      if (who === "gold") {
        if (!(g.doc.reward === 1 && g.doc.strict_pass)) failures.push(`the gold transcript must score 1.00, got ${g.doc.reward}, failed [${g.doc.info.failed.join(", ")}]`)
        if (!sameSet(g.doc.info.checks, checkNames)) failures.push(`reward.json checks [${g.doc.info.checks.join(", ")}] differ from task.json checks [${checkNames.join(", ")}]`)
        const again = await serial("gold (second run)", text, "gold_again")
        if (again && again.raw !== g.raw) failures.push("grading the gold transcript twice gave different reward.json")
      } else if (d.mistakes[who]) {
        if (!(g.doc.reward < 1 && sameSet(g.doc.info.failed, d.mistakes[who]!.fails))) failures.push(`the ${who} transcript must score below 1.00 and fail exactly [${d.mistakes[who]!.fails.join(", ")}], got ${g.doc.reward}, [${g.doc.info.failed.join(", ")}]`)
      } else if (g.doc.reward >= 1) failures.push(`the ${who} transcript scores 1.00`)
    }
    for (const [who, text] of [["missing", null], ["empty", ""]] as const) {
      const g = await serial(who, text)
      if (g && !(g.doc.reward === 0 && ["no_submission", "no_answer_file"].includes(g.doc.failure_category ?? ""))) failures.push(`${who} serial text must score 0 as no_submission, got ${g.doc.reward}, ${g.doc.failure_category}`)
    }
    if (rewards.fake) rewards.faked = rewards.fake
    else failures.push("a fake that only prints the expected text was not graded")
  }
}
