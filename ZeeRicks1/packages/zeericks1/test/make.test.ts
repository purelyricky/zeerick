import { describe, expect, test } from "bun:test"
import { spawnSync } from "node:child_process"
import { existsSync, readdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { PermissionPolicy } from "../../core/src/permission/policy"
import { paths } from "../src/config"
import { checkPackage, localLibrary } from "../src/delivery/checks"
import { exportPackage, ExportRefused } from "../src/delivery/export"
import { listFiles, packageHash } from "../src/delivery/package"
import { rehearse } from "../src/delivery/rehearsal"
import { deskCall, DESK_TOOLS, inBox, ledger } from "../src/desk/server"
import { emptyResult, interrupt, PERMISSIONS, tally, taskerPrompt, waitForDesk, writeDesk } from "../src/desk/session"
import { UnavailableJev } from "../src/jev/adapter"
import { make } from "../src/make"
import { selftestFreecad, selftestJev, selftestResearch } from "../src/selftest"
import { readStatus, setMarker } from "../src/status"
import { libraryList, taskCheck, taskResult } from "../src/taskcmds"
import { cleanUp } from "../src/housekeeping"
import { Task } from "../src/task"
import { loadType, returnForm, typeDir, typeIds } from "../src/types"
import { zipDirectory } from "../src/zip"
import { fakeRunner } from "../src/freecad/runner"
import { declaration, doubleDeps, fakeBoard, fakeBox, FIRMWARE_FILES, IDEA_FILES, ideaVerdict, PACKAGE_FILES, QUOTE, read, reviewers, scriptedTasker, writePackage, type Files } from "./doubles"

// Every test in this file runs on TEST DOUBLES: a scripted tasker and reviewers, a fake box that writes canned files,
// an invented corpus and standard, and an unavailable Jev. They test orchestration, checks and file layout, never
// geometry, a model or the platform.

const type = loadType("cad-freecad")

async function checked(files: Files) {
  const { deps, dir } = await doubleDeps()
  const root = join(dir, "pkg")
  writePackage(root, files)
  return { ...checkPackage({ root, type, form: returnForm(type.id), library: localLibrary(deps.config, type.domains) }), root, deps }
}
const withDeclaration = (change: (d: any) => void, files: Files = PACKAGE_FILES()) => {
  const d = declaration() as any
  change(d)
  return { ...files, "task.json": JSON.stringify(d) }
}

describe("make with test doubles: a FIXTURE run", () => {
  test("fixture run: a refused idea is not built; the next one is told why", async () => {
    const { generator, ideas } = reviewers({ idea: [ideaVerdict({ gradable_static: false })] })
    const { tasker, seen, ideaSessions } = scriptedTasker()
    const { deps, config } = await doubleDeps({ tasker, generator })
    const o = await make({ deps })
    expect(o.kind).toBe("exported")
    expect(ideas.length).toBe(2)
    expect(ideaSessions[1]!.message).toContain("cannot be graded on one static part")
    expect(seen.length).toBe(1)
    expect(ledger(config).map((u) => u.title)).toContain("rejected")
  })

  test("fixture run: three refused ideas stop the run with nothing built", async () => {
    const no = ideaVerdict({ derivable: false })
    const { tasker, seen } = scriptedTasker()
    const { deps } = await doubleDeps({ tasker, generator: reviewers({ idea: [no, no, no, no, no, no] }).generator })
    const o = await make({ deps })
    expect(o.kind === "stopped" && o.message).toContain("3 idea(s) refused")
    expect(seen.length).toBe(0)
  })

  test("fixture run: a card with an invented quotation never reaches the paid judge", async () => {
    const bad = IDEA_FILES({ standard: { ...declaration().standard, quote: "a requirement that is printed nowhere in the library" } })
    const { generator, ideas } = reviewers()
    const { tasker, ideaSessions } = scriptedTasker([PACKAGE_FILES()], [bad, bad, bad, bad, bad, bad])
    const { deps } = await doubleDeps({ tasker, generator })
    const o = await make({ deps })
    expect(o.kind === "stopped" && o.message).toContain("not in the standard")
    expect(ideas.length).toBe(0)
    expect(ideaSessions.length).toBe(6) // each idea gets one mend
  })

  test("fixture run: a fault of the idea drops it instead of paying to patch it", async () => {
    const noSource = { pass: false, blocking: ["other rule"], warnings: [], second_source_same_rule: false }
    const { generator } = reviewers({ checker: [noSource] })
    const { tasker, seen, ideaSessions } = scriptedTasker()
    const { deps, config } = await doubleDeps({ tasker, generator })
    const o = await make({ deps })
    if (o.kind !== "exported") throw new Error(JSON.stringify(o))
    expect(ideaSessions.length).toBe(2)
    expect(seen.map((s) => s.message.startsWith("Build"))).toEqual([true, true]) // no repair session
    const state = Task.open(join(paths(config).work, o.id)).state
    expect(state.rejected[0]!.why.join()).toContain("no second source")
    expect(existsSync(join(paths(config).work, o.id, "box", "dropped", "1", "package", "task.json"))).toBe(true)
  })

  test("fixture run: the token ceiling is the task's, covers reviews, and a resume does not reset it", async () => {
    const { tasker, seen } = scriptedTasker([PACKAGE_FILES()], [], 60_000)
    const { deps, config } = await doubleDeps({ tasker })
    deps.config.limits.max_tokens = 120_500
    const o = await make({ deps })
    if (o.kind !== "stopped") throw new Error(JSON.stringify(o))
    expect(o.message).toContain("token")
    const used = () => Task.open(join(paths(config).work, o.id)).state
    expect(used().tokens.input).toBe(120_000)
    await make({ deps, resume: o.id })
    expect(used().tokens.input).toBe(120_000)
    expect(seen.length).toBe(1)
  })

  test("fixture run: author, rehearse, review, export to fixture-out/ and never submit/", async () => {
    const { deps, config } = await doubleDeps()
    const o = await make({ deps })
    if (o.kind !== "exported") throw new Error(JSON.stringify(o))
    expect(o.fixture).toBe(true)
    expect(o.dir).toContain("fixture-out")
    expect(existsSync(paths(config).submit)).toBe(false)
    expect(read(join(o.dir, "DO-NOT-UPLOAD-FIXTURE-RUN.txt"))).toContain("never be uploaded")
    expect(o.estimate).toBe(55)
    expect(o.calls).toBe(15) // 5 idea steps, 1 judge, 5 build steps, 4 reviews
  })

  test("fixture run: submit/ holds only what is uploaded; the rest is the studio's record (findings 4, 16)", async () => {
    const { deps, config } = await doubleDeps()
    const o = await make({ deps })
    if (o.kind !== "exported") throw new Error(JSON.stringify(o))
    expect(o.id).toMatch(/^cad-1-\d{8}-\d{4}$/)
    expect(listFiles(o.dir).files).toEqual([
      "3-task-files/datasheet.txt", "4-prompt/PROMPT.md", "4-prompt/title.txt", "5.1-steps/paste-one-step-per-line.txt", "5.1-steps/steps.md",
      "5.2-correct-answer/gold.py", "5.3-common-mistakes/naive_a.py", "5.3-common-mistakes/naive_b.py",
      "5.4-verifier/grade.py", "5.4-verifier/report.py", "DO-NOT-UPLOAD-FIXTURE-RUN.txt", "READ-ME-DO-NOT-UPLOAD.txt",
    ])
    expect(read(join(o.dir, "READ-ME-DO-NOT-UPLOAD.txt"))).toContain("AI-authored")
    for (const f of listFiles(o.dir).files.filter((f) => /^[345]/.test(f))) expect(read(join(o.dir, f))).not.toMatch(/zee.?ricks?|zr1|tasker|rehears/i)
    expect(read(join(o.dir, "READ-ME-DO-NOT-UPLOAD.txt"))).not.toMatch(/\bI (confirm|certify)\b|made this task without AI/i)
    const record = join(paths(config).work, o.id, "record")
    const form = JSON.parse(read(join(record, "form.json")))
    expect(form.fields.length).toBe(returnForm(type.id).fields.length)
    for (const f of form.fields) {
      expect(f.value).not.toBeNull()
      expect(typeof f.proof).toBe("string")
    }
    expect(JSON.parse(read(join(record, "manifest.json")))).toMatchObject({ label: "AI-authored", ai_authored: true, platform_verified: false, fixture_run: true })
    expect(read(join(record, "CHECK.md"))).toContain("NOT CONFIRMED")
    expect(read(join(o.dir, "5.1-steps/paste-one-step-per-line.txt")).trim().split("\n").length).toBe(2)
  })

  test("fixture run: a failed rehearsal goes back to the tasker as review comments, then exports", async () => {
    const files = PACKAGE_FILES()
    const { tasker, seen } = scriptedTasker([{ ...files, "evidence/alternate.py": null }, { "evidence/alternate.py": "# another size\n" }])
    const { deps } = await doubleDeps({ tasker })
    expect((await make({ deps })).kind).toBe("exported")
    expect(seen.length).toBe(2)
    expect(seen[1]!.message).toContain("evidence/alternate.py is missing")
    expect(seen[1]!.maxSteps).toBe(deps.config.limits.repair_steps)
  })

  test("fixture run: a package whose grader image would not build is never exported", async () => {
    const { deps } = await doubleDeps({ box: fakeBox({ noScene: true }) })
    deps.config.limits.max_repairs = 0
    const o = await make({ deps })
    expect(o.kind === "stopped" && o.message).toContain("verifier build fails")
  })

  test("fixture run: a wrong answer that fails the wrong checks is never exported", async () => {
    const { deps, config } = await doubleDeps({ box: fakeBox({ fails: { naive_a: ["fit"] } }) })
    deps.config.limits.max_repairs = 1
    const o = await make({ deps })
    expect(o.kind).toBe("stopped")
    if (o.kind !== "stopped") return
    expect(o.message).toContain("naive_a must score below 1.00 and fail exactly [deep]")
    expect(read(join(paths(config).work, o.id, "CHECK.md"))).toContain("NOT FINISHED")
    expect(existsSync(join(config.workspace, "fixture-out"))).toBe(false)
  })

  test("fixture run: an image with another digest fails before any model call (finding 15)", async () => {
    const { tasker, seen } = scriptedTasker()
    const { deps } = await doubleDeps({ tasker, box: fakeBox({ digest: "sha256:1964a009" }) })
    const o = await make({ deps })
    expect(o.kind === "blocked" && o.message).toContain("is not the platform's sha256:1ca6b6a0")
    expect(seen.length).toBe(0)
  })

  test("fixture run: a reviewer's pass does not outlive the files it passed", async () => {
    const judgeSaysEasy = { pass: false, blocking: [], warnings: [], causes: { a: false, b: false, c: false, d: false }, mistakes_realistic: false, derivable: true, decision: "repair" }
    const { generator, asked } = reviewers({ judge: [judgeSaysEasy] })
    const { tasker, seen } = scriptedTasker([PACKAGE_FILES(), { "agent/PROMPT.md": PACKAGE_FILES()["agent/PROMPT.md"] + "Revised.\n" }])
    const { deps } = await doubleDeps({ tasker, generator })
    expect((await make({ deps })).kind).toBe("exported")
    expect(seen[1]!.message).toContain("not a mistake a capable engineer would make")
    // The prompt changed, so all of them saw something new.
    expect(asked).toEqual(["reader", "checker", "attacker", "judge", "reader", "checker", "attacker", "judge"])
  })

  test("fixture run: a reviewer shown nothing new is not paid for again", async () => {
    const failed = { pass: false, blocking: ["a cheat passes"], warnings: [] }
    const { generator, asked } = reviewers({ attacker: [failed] })
    // Only the grader changes: the blind reader never sees it.
    const { tasker } = scriptedTasker([PACKAGE_FILES(), { "verifier/grade.py": "REQUIREMENTS = []  # tightened\n" }])
    const { deps } = await doubleDeps({ tasker, generator })
    expect((await make({ deps })).kind).toBe("exported")
    expect(asked).toEqual(["reader", "checker", "attacker", "judge", "checker", "attacker", "judge"])
  })

  test("a session is stopped on the server, not only on this side", async () => {
    const calls: string[][] = []
    await interrupt("ses_1", "d", async (args) => (calls.push(args), "ok"))
    expect(calls).toEqual([["api", "session.interrupt", "--param", "sessionID=ses_1"]])
    const r = emptyResult()
    tally(r, JSON.stringify({ type: "step_start", sessionID: "ses_2" }))
    expect(r.sessionID).toBe("ses_2")
  })

  test("fixture run: bytes a review rejected are not paid for twice", async () => {
    const reject = { pass: false, blocking: ["ambiguous"], warnings: [], idea_given_away: false }
    const { generator, asked } = reviewers({ reader: [reject, reject] })
    const { deps } = await doubleDeps({ generator })
    deps.config.limits.max_repairs = 2
    deps.config.limits.max_ideas = 1
    expect((await make({ deps })).kind).toBe("stopped")
    expect(asked).toEqual(["reader", "checker", "attacker", "judge"])
  })

  test("a Jev disagreement buys a second look, not a veto (finding 12)", async () => {
    const { generator, asked } = reviewers()
    const { deps } = await doubleDeps({ generator })
    deps.jev = { noul: async () => ({ ok: true, noul: 0.9, model: "stub" }), rank: new UnavailableJev("x").rank } as any
    const o = await make({ deps })
    expect(o.kind).toBe("exported")
    expect(asked.filter((a) => a === "reader").length).toBe(2)
  })

  test("export is refused when a file changed after the rehearsal", async () => {
    const { deps, dir } = await doubleDeps()
    const root = join(dir, "pkg")
    writePackage(root, PACKAGE_FILES())
    const r = await rehearse({ type, box: fakeBox(), packageDir: root, workDir: join(dir, "reh") })
    expect(r.passed).toBe(true)
    writeFileSync(join(root, "agent/PROMPT.md"), "edited")
    expect(packageHash(root)).not.toBe(r.hash)
    const input = { type, form: returnForm(type.id), id: "x", root, out: join(dir, "out"), record: join(dir, "record"), rehearsal: r, rehearsalDir: join(dir, "reh"), checks: { blocking: [], warnings: [] }, fixture: true, briefConfirmed: false }
    expect(() => exportPackage(input)).toThrow(ExportRefused)
    expect(() => exportPackage(input)).toThrow(/changed after the rehearsal/)
    expect(deps.config).toBeDefined()
  })

  test("a tasker's edit is rechecked; a broken edit marks the package a draft", async () => {
    const { deps, config } = await doubleDeps()
    const o = await make({ deps })
    if (o.kind !== "exported") throw new Error(JSON.stringify(o))
    const prompt = join(o.dir, "4-prompt/PROMPT.md")
    writeFileSync(prompt, read(prompt) + "Reworded.\n")
    const good = await taskCheck(deps, o.id, () => {})
    expect(good.lines.join("\n")).toContain("No model reviewed the edit")
    expect(good.ok).toBe(true)
    expect(read(prompt)).toContain("Reworded.")
    writeFileSync(prompt, "no answer paths here\n")
    expect((await taskCheck(deps, o.id, () => {})).ok).toBe(false)
    const record = join(paths(config).work, o.id, "record")
    expect(JSON.parse(read(join(record, "manifest.json"))).state).toBe("draft")
    expect(read(join(record, "CHECK.md"))).toStartWith("**FAILED")
    expect(libraryList(config)[0]).toContain("draft")
  })

  test("online states come only from a pasted result with a name", async () => {
    const { deps, config, dir } = await doubleDeps()
    const o = await make({ deps })
    if (o.kind !== "exported") throw new Error(JSON.stringify(o))
    const file = join(dir, "verify.txt")
    writeFileSync(file, "SOUND")
    expect(() => taskResult(config, o.id, file, { state: "verified-online" })).toThrow(/--by/)
    expect(() => taskResult(config, o.id, file, { state: "great", by: "A" })).toThrow(/must be one of/)
    taskResult(config, o.id, file, { state: "verified-online", by: "tasker-1", lesson: "too easy" })
    expect(JSON.parse(read(join(paths(config).work, o.id, "record", "manifest.json"))).state).toBe("verified-online")
    expect(read(join(config.workspace, "lessons", "cad-freecad.md"))).toContain("too easy")
  })

  test("earlier unfinished runs are deleted, their ideas remembered, and numbers are not reused", async () => {
    const { deps, config } = await doubleDeps({ box: fakeBox({ fails: { naive_a: ["fit"] } }) })
    deps.config.limits.max_repairs = 0
    deps.config.limits.max_ideas = 1
    deps.config.cleanup = true
    const first = await make({ deps })
    if (first.kind !== "stopped") throw new Error(JSON.stringify(first))
    expect(first.id).toStartWith("cad-1-")
    expect(cleanUp(config)).toEqual([first.id])
    expect(existsSync(join(paths(config).work, first.id))).toBe(false)
    expect(ledger(config).map((u) => u.idea)).toContain(declaration().idea)
    const second = await make({ deps })
    expect(second.kind === "stopped" && second.id).toStartWith("cad-2-")
  })

  test("by default every file is kept", async () => {
    const { deps, config } = await doubleDeps()
    const o = await make({ deps })
    if (o.kind !== "exported") throw new Error(JSON.stringify(o))
    expect(cleanUp(config)).toEqual([])
    expect(existsSync(join(paths(config).work, o.id, "rehearsal"))).toBe(true)
  })

  test("cleaning never touches a finished package, only its leftovers", async () => {
    const { deps, config } = await doubleDeps()
    config.cleanup = true
    const o = await make({ deps })
    if (o.kind !== "exported") throw new Error(JSON.stringify(o))
    const before = listFiles(o.dir).files
    expect(cleanUp(config)).toEqual([])
    expect(listFiles(o.dir).files).toEqual(before)
    const work = join(paths(config).work, o.id)
    expect(readdirSync(join(work, "box"))).toEqual(["package"])
    expect(existsSync(join(work, "rehearsal"))).toBe(false)
    expect((await taskCheck(deps, o.id, () => {})).ok).toBe(true)
  })

  test("everything missing is named at once, before any task or model call", async () => {
    const { deps, config } = await doubleDeps({ box: null, noStandard: true, requireVerified: true })
    const o = await make({ deps })
    if (o.kind !== "blocked") throw new Error(o.kind)
    for (const m of ["Docker", "research: pending", "no design standard"]) expect(o.missing.join("; ")).toContain(m)
    expect(existsSync(paths(config).work)).toBe(false)
  })

  test("unknown type names the known ones", () => {
    expect(() => loadType("toaster")).toThrow(/cad-freecad/)
    expect(typeIds()).toContain("cad-freecad")
    expect(loadType("cad").id).toBe("cad-freecad")
  })
})

describe("the default gate: builds and runs, no model judges it (TEST DOUBLES)", () => {
  test("with improving off: one session, then export once it builds and runs; no reviewer is called", async () => {
    const { generator, asked, ideas } = reviewers()
    const { tasker, seen, ideaSessions } = scriptedTasker()
    const { deps } = await doubleDeps({ tasker, generator })
    deps.config.model_review = false
    deps.config.improve = false
    const o = await make({ deps })
    if (o.kind !== "exported") throw new Error(JSON.stringify(o))
    expect([asked.length, ideas.length, ideaSessions.length, seen.length]).toEqual([0, 0, 0, 1])
    expect(seen[0]!.message).toStartWith("Make one")
  })

  test("idea review without the gate: refused ideas stop the run before anything is built", async () => {
    const easy = ideaVerdict({ computed_chain: false })
    const { generator, ideas } = reviewers({ idea: [easy, easy, easy] })
    const { tasker, seen, ideaSessions } = scriptedTasker()
    const { deps } = await doubleDeps({ tasker, generator })
    Object.assign(deps.config, { model_review: false, idea_review: true, improve: false })
    const o = await make({ deps })
    expect(o.kind === "stopped" && o.message).toContain("chain of calculations")
    expect([ideas.length, ideaSessions.length, seen.length]).toEqual([3, 3, 0])
  })

  test("a sound idea with a mendable defect is mended, not replaced", async () => {
    const { generator, ideas } = reviewers({ idea: [ideaVerdict({ second_source_same_rule: false })] })
    const { tasker, seen, ideaSessions } = scriptedTasker()
    const { deps, config } = await doubleDeps({ tasker, generator })
    Object.assign(deps.config, { model_review: false, idea_review: true, improve: false })
    const o = await make({ deps })
    if (o.kind !== "exported") throw new Error(JSON.stringify(o))
    expect([ideas.length, ideaSessions.length, seen.length]).toEqual([2, 2, 1])
    expect(ideaSessions[1]!.message).toStartWith("Your idea card was refused, but its core holds")
    expect(ideaSessions[1]!.maxSteps).toBe(deps.config.limits.revise_steps)
    expect(Task.open(join(paths(config).work, o.id)).state.rejected).toEqual([])
  })

  const harsh = { pass: false, blocking: ["the prompt is ambiguous"], warnings: [], idea_given_away: false }

  test("by default the self-review feeds one improvement and never blocks the hand-over", async () => {
    const { generator, asked } = reviewers({ reader: [harsh] })
    const { tasker, seen } = scriptedTasker([PACKAGE_FILES(), { "agent/PROMPT.md": PACKAGE_FILES()["agent/PROMPT.md"] + "Clearer.\n" }])
    const { deps, config } = await doubleDeps({ tasker, generator })
    deps.config.model_review = false
    const o = await make({ deps })
    if (o.kind !== "exported") throw new Error(JSON.stringify(o))
    expect(seen.length).toBe(2)
    expect(seen[1]!.message).toContain("the prompt is ambiguous")
    expect(asked.length).toBe(4)
    expect(read(join(o.dir, "4-prompt/PROMPT.md"))).toContain("Clearer.")
    expect(read(join(paths(config).work, o.id, "record", "CHECK.md"))).toContain("did not block")
  })

  test("an improvement that breaks the package is thrown away and the working one handed over", async () => {
    const { generator } = reviewers({ reader: [harsh] })
    const { tasker } = scriptedTasker([PACKAGE_FILES(), { "agent/PROMPT.md": "broken: no answer paths\n" }])
    const { deps } = await doubleDeps({ tasker, generator })
    deps.config.model_review = false
    const o = await make({ deps })
    if (o.kind !== "exported") throw new Error(JSON.stringify(o))
    expect(read(join(o.dir, "4-prompt/PROMPT.md"))).toContain("/app/part.FCStd")
  })

  test("every type ships what its tasker needs", async () => {
    expect(typeIds()).toEqual(["cad-freecad", "nano-matter", "nucleo-h503rb", "psoc6-ai", "uno-q", "xg24-devkit"])
    for (const id of typeIds()) {
      const t = loadType(id)
      expect(t.image).toContain("@sha256:")
      expect(returnForm(id).fields.length).toBeGreaterThan(8)
      const prompt = await taskerPrompt(id)
      expect(prompt).toContain("## The hand-in")
      expect(prompt).not.toContain("__")
      if (t.family === "firmware") expect(prompt).toContain(t.answer_example!)
      for (const f of ["brief.md", "box.md"]) expect(read(join(typeDir(id), f))).not.toContain("dop.hashlist.com")
    }
  })

  test("firmware: a reference that does not build is never exported", async () => {
    const { tasker } = scriptedTasker([FIRMWARE_FILES()])
    const type = loadType("nucleo-h503rb")
    const { deps } = await doubleDeps({ tasker, box: fakeBoard(type, { broken: ["naive_a"] }) })
    deps.config.model_review = false
    const o = await make({ deps, type: type.id })
    expect(o.kind === "stopped" && o.message).toContain("naive_a does not build with stm32h5-build")
  })

  test("firmware: export says it never ran on hardware and that the serial input is assumed", async () => {
    const { tasker } = scriptedTasker([FIRMWARE_FILES()])
    const type = loadType("nano-matter")
    const { deps } = await doubleDeps({ tasker, box: fakeBoard(type) })
    deps.config.model_review = false
    const o = await make({ deps, type: type.id })
    if (o.kind !== "exported") throw new Error(JSON.stringify(o))
    expect(JSON.parse(read(join(deps.config.workspace, "work", o.id, "record", "manifest.json")))).toMatchObject({ hardware_verified: false, verifier_input: "assumed", transcripts: "synthetic" })
    expect(read(join(o.dir, "READ-ME-DO-NOT-UPLOAD.txt"))).toContain("Never run on a board")
    expect(read(join(o.dir, "READ-ME-DO-NOT-UPLOAD.txt"))).toContain("add  /app/mysketch/")
    const form = JSON.parse(read(join(deps.config.workspace, "work", o.id, "record", "form.json")))
    expect(form.fields.find((f: any) => f.field === "answer paths").value).toBe("/app/mysketch/")
    expect(form.fields.find((f: any) => f.field === "correct answer").proof).toContain("compile.sh")
    expect(listFiles(join(deps.config.workspace, "work", o.id, "record")).files).toContain("evidence/transcripts/fake.txt")
  })

  test("firmware reviewers see the starter sources and are told it is not CAD", async () => {
    const type = loadType("nano-matter")
    const seen: { system: string; user: string }[] = []
    const base = reviewers().generator
    const generator = { ...base, complete: async (req: { system: string; user: string }) => (seen.push(req), base.complete(req)) }
    const { tasker } = scriptedTasker([{ ...FIRMWARE_FILES(), "environment/data/task/main.c": "int main(void) { return 0; } /* STARTER */\n" }])
    const { deps } = await doubleDeps({ tasker, generator, box: fakeBoard(type) })
    deps.config.model_review = false
    const o = await make({ deps, type: type.id })
    expect(o.kind === "exported" ? "exported" : JSON.stringify(o)).toBe("exported")
    expect(seen.length).toBeGreaterThan(0)
    for (const q of seen) expect(q.system).toContain("THIS IS A FIRMWARE TASK")
    expect(seen[0]!.user).toContain("STARTER")
  })

  test("a pointer to a file that is not uploaded is blocked", async () => {
    const r = await checked({ ...PACKAGE_FILES(), "references/gold.py": "# see HANDOFF.md\n" })
    expect(r.blocking.join()).toContain("HANDOFF.md")
  })

  test("firmware: code that would survive a mass erase is blocked", async () => {
    const { deps, dir } = await doubleDeps()
    const type = loadType("nucleo-h503rb")
    const root = join(dir, "fw")
    writePackage(root, { ...FIRMWARE_FILES(), "references/gold.py": "# correct\nSRC = 'HAL_FLASHEx_OBProgram(&ob);'\n" })
    const r = checkPackage({ root, type, form: returnForm(type.id), library: localLibrary(deps.config, type.domains) })
    expect(r.blocking.join()).toContain("option bytes")
  })
})

describe("checks: what blocks and what only warns (TEST DOUBLES)", () => {
  test("the fixture package has nothing blocking", async () => {
    expect((await checked(PACKAGE_FILES())).blocking).toEqual([])
  })

  test("finding 10 and 11: ordinary words and shared phrasing warn, private file names block", async () => {
    const files = PACKAGE_FILES()
    const soft = await checked({ ...files, "agent/PROMPT.md": files["agent/PROMPT.md"] + "Use a cross section 5 mm square, a golden finish, see section 5. Increase the seat depth by ten percent when the widget.\n", "verifier/grade.py": "# reference plane\nREQUIREMENTS = []\n" })
    expect(soft.blocking).toEqual([])
    expect(soft.warnings.join("\n")).toContain("six consecutive words")
    const hard = await checked({ ...files, "agent/PROMPT.md": files["agent/PROMPT.md"] + "Do not read gold.py.\n" })
    expect(hard.blocking.join("\n")).toContain("names the private file gold.py")
  })

  test("finding 5: a handbook cannot stand in for the standard, and an invented number is blocked", async () => {
    const book = await checked(withDeclaration((d) => (d.standard.doc_id = "synth-handbook-a")))
    expect(book.blocking.join("\n")).toContain("is a handbook, not a standard")
    const invented = await checked(withDeclaration((d) => (d.numbers[0].value = 2.2)))
    expect(invented.blocking.join("\n")).toContain("cannot be guessed")
    const misquoted = await checked(withDeclaration((d) => (d.standard.quote = QUOTE.replace("1.5", "1.6"))))
    expect(misquoted.blocking.join("\n")).toContain("not in the standard")
    const clause = await checked({ ...PACKAGE_FILES(), "agent/PROMPT.md": PACKAGE_FILES()["agent/PROMPT.md"] + "Apply REQ 7.\n" })
    expect(clause.blocking.join("\n")).toContain("deciding clause number REQ 7")
  })

  test("finding 9: the second source need not carry the same literal number", async () => {
    const r = await checked(withDeclaration((d) => (d.second_source = { doc_id: "synth-handbook-a", page: 3, quote: "The gasket pocket shall not exceed 4 mm in depth when the gasket thickness is 3 mm." })))
    expect(r.blocking).toEqual([])
  })

  test("finding 8 and 14: nested handouts and PDF block; a figure with its numbers in text is allowed", async () => {
    const files = PACKAGE_FILES()
    expect((await checked({ ...files, "environment/data/task/curve.png": "x" })).blocking).toEqual([])
    expect((await checked({ ...files, "environment/data/task/parts/a.step": "x" })).blocking.join("\n")).toContain("nested")
    expect((await checked({ ...files, "environment/data/task/sheet.pdf": "x" })).blocking.join("\n")).toContain("no PDF")
  })

  test("finding 13: two wrong answers may fail the same check", async () => {
    const r = await checked(withDeclaration((d) => (d.mistakes = { naive_a: { summary: "a", fails: ["deep"] }, naive_b: { summary: "b", fails: ["deep", "fit"] } })))
    expect(r.blocking).toEqual([])
  })

  test("anything uploaded that names the authoring tool is blocked", async () => {
    const files = PACKAGE_FILES()
    for (const line of ["# made by ZeeRicks1", "# the studio runs this", "# see /app/kit/report.py", "# passes rehearsal"]) {
      const r = await checked({ ...files, "references/gold.py": `# correct\n${line}\n` })
      expect(r.blocking.join()).toContain("authoring tool")
    }
  })

  test("the kit files a tasker starts from carry no such words", async () => {
    const { deps, dir } = await doubleDeps()
    for (const id of typeIds()) {
      const root = join(dir, id)
      const kit = join(typeDir(id), "kit")
      for (const f of readdirSync(kit)) writePackage(root, { [`verifier/${f}`]: read(join(kit, f)) })
      const r = checkPackage({ root, type: loadType(id), form: returnForm(id), library: localLibrary(deps.config, ["cad"]) })
      expect(r.blocking.filter((b) => b.includes("authoring tool"))).toEqual([])
    }
  })

  test("the code screen refuses a syntax error and a network import", async () => {
    const files = PACKAGE_FILES()
    const r = await checked({ ...files, "verifier/grade.py": "def (:\n", "verifier/report.py": "import socket\n" })
    expect(r.blocking.join("\n")).toContain("syntax error")
    expect(r.blocking.join("\n")).toContain("network or native-escape")
  })

  test("a placeholder, a missing wrong and an unexplained missing field block", async () => {
    const files = PACKAGE_FILES()
    const r = await checked({ ...files, "references/naive_b.py": null, "references/gold.py": "# TODO\n", "task.json": JSON.stringify({ ...declaration(), not_used: {} }) })
    const all = r.blocking.join("\n")
    expect(all).toContain("at least 2 wrong answers")
    expect(all).toContain("placeholder")
    expect(all).toContain("state in task.json not_used why")
  })
})

describe("the desk: what the tasker can and cannot touch", () => {
  test("only the desk's tools and the web are allowed; shell, files, the platform and local addresses are denied", () => {
    const decide = (action: string, resource = "*") => PermissionPolicy.evaluate(PermissionPolicy.fromRules(PERMISSIONS as never), action, resource).effect
    for (const a of ["shell", "bash", "read", "edit", "glob", "grep", "external_directory", "task", "subagent", "skill", "question", "zeericks1-research_research_search"]) expect(decide(a)).toBe("deny")
    for (const a of ["zr1desk_box_run", "zr1desk_rehearse", "zr1desk_research_search", "websearch"]) expect(decide(a)).toBe("allow")
    expect(decide("webfetch", "https://example.org/a")).toBe("allow")
    for (const u of ["https://dop.hashlist.com/app", "http://localhost:4096/x", "http://127.0.0.1/x", "file:///C:/pinecone.md"]) expect(decide("webfetch", u)).toBe("deny")
  })

  test("paths outside /app are refused", async () => {
    const { dir } = await doubleDeps()
    const task = join(dir, "work", "t")
    expect(inBox(task, "/app/package/x.py")).toContain(join("box", "package", "x.py"))
    for (const p of ["../state.json", "/app/../../state.json", "/etc/passwd", "C:/Users/x", "/app/a/../../.."]) expect(() => inBox(task, p)).toThrow(/outside/)
  })

  test("the box tool runs only in the box, and other tasks show only title and idea", async () => {
    const { deps, config } = await doubleDeps()
    const o = await make({ deps })
    if (o.kind !== "exported") throw new Error(o.kind)
    expect(ledger(config)).toEqual([{ id: o.id, title: "FIXTURE widget seat", idea: declaration().idea }])
    const desk = { config, type, taskRoot: join(paths(config).work, "other"), box: fakeBox(), tools: deps.tools, jev: deps.jev }
    await expect(deskCall(desk, "box_write", { path: "../../x", content: "y" })).rejects.toThrow(/outside/)
    await expect(deskCall(desk, "shell", {})).rejects.toThrow(/unknown tool/)
    expect((await deskCall(desk, "rank_ideas", { ideas: [{ id: "a", text: "b" }] })).text).toContain("skipped")
    expect(DESK_TOOLS.map((t) => t.name)).toEqual(["box_run", "box_write", "box_read", "box_list", "rehearse", "rank_ideas", "idea_ledger"])
  })

  test("the agent definition is written outside the box and the task, with a step limit", async () => {
    const { config, dir } = await doubleDeps()
    const taskRoot = join(dir, "work", "t")
    const desk = writeDesk({ config, taskRoot, type: type.id, maxSteps: 7 }, "prompt", join(dir, "desks"))
    expect(desk.startsWith(taskRoot)).toBe(false)
    const agent = read(join(desk, ".opencode", "agent", "zeericks1-tasker.md"))
    expect(agent).toContain("steps: 7")
    expect(agent).toContain('action: "*"')
    expect(read(join(desk, "opencode.jsonc"))).toContain('"serve"')
  })

  test("no session starts until the desk's tool server is connected", async () => {
    let calls = 0
    expect(await waitForDesk("d", async () => (++calls < 2 ? "No MCP servers configured" : "x zr1desk             connected"))).toBeUndefined()
    expect(calls).toBe(2)
    expect(await waitForDesk("d", async () => "x zr1desk  failed", 1)).toContain("did not connect")
  })

  test("session events are counted as steps, tokens and tool use", () => {
    const r = emptyResult()
    tally(r, JSON.stringify({ type: "step_finish", part: { tokens: { input: 10, output: 2, cache: { read: 4 } }, cost: 0.5 } }))
    expect(tally(r, JSON.stringify({ type: "tool_use", part: { tool: "zr1desk_box_run", state: { status: "completed" } } }))).toBe("zr1desk_box_run")
    tally(r, "not json")
    expect(r).toMatchObject({ steps: 1, cost: 0.5, tokens: { input: 10, output: 2, cacheRead: 4 }, tools: { zr1desk_box_run: 1 } })
  })
})

describe("status markers and selftests", () => {
  test("verified cannot be set outside a selftest", async () => {
    const { config } = await doubleDeps()
    expect(() => setMarker(config, "freecad", "verified", "by hand")).toThrow(/only a passing selftest/)
    setMarker(config, "freecad", "failed", "by hand", "ok to record a failure")
    expect(readStatus(config).freecad.state).toBe("failed")
  })

  test("selftest freecad on a fake runner reports its checks but can never verify", async () => {
    const { config } = await doubleDeps()
    const o = await selftestFreecad(config, { runner: fakeRunner(() => ({})) })
    expect(o.state).toBe("pending")
    expect(o.detail).toContain("synthetic runner")
  })

  test("selftest freecad with no runner at all stays pending, not failed", async () => {
    const { config } = await doubleDeps()
    const o = await selftestFreecad({ ...config, freecad_runner: "local", freecadcmd_path: "definitely-not-freecadcmd" })
    expect(o.state).toBe("pending")
    expect(o.detail).toContain("install Docker Desktop")
  })

  test("selftest jev without a key stays pending", async () => {
    const { config } = await doubleDeps()
    expect((await selftestJev(config, { env: {} })).state).toBe("pending")
  })

  test("selftest jev against a FIXTURE fetch exercises the checks but cannot verify", async () => {
    const { config } = await doubleDeps()
    const fixtureFetch = (async (url: string, init: RequestInit) => {
      const auth = (init.headers as Record<string, string> | undefined)?.Authorization
      if (url.endsWith("/v1/models")) return Response.json([{ name: "jev-1.14.0" }])
      if (auth === "Bearer zr1-invalid-key") return new Response("{}", { status: 401 })
      const body = JSON.parse(String(init.body))
      if (Object.keys(body.questions).length === 0) return new Response("{}", { status: 422 })
      const answers: Record<string, unknown> = {}
      for (const [id, q] of Object.entries<any>(body.questions)) answers[id] = q.type === "choice" ? { type: "choice", choice: "technical", confidence: 1, probabilities: { billing: 0, technical: 1, sales: 0 } } : q.type === "score" ? { type: "score", score: 0.6, confidence: 0.4, legend: {}, probabilities: { "0": 0.4, "1": 0.6, "2": 0 } } : { type: "noul", noul: 0.99 }
      return Response.json({ model: "jev-1.14.0", answers })
    }) as unknown as typeof fetch
    const o = await selftestJev(config, { env: { TYPESAFE_API_KEY: "k" }, fetch: fixtureFetch })
    expect(o.lines.filter((l) => l.includes("FAIL"))).toEqual([])
    expect(o.state).toBe("pending")
    expect(o.detail).toContain("fixture")
  })

  test("selftest research on the synthetic corpus runs its checks but cannot verify", async () => {
    const { config, manifest, store, embedder } = await doubleDeps({ noStandard: true })
    const o = await selftestResearch(config, { manifest, store, embedder })
    expect(o.state).toBe("pending")
    expect(o.detail).toContain("synthetic")
    expect(o.lines.find((l) => l.includes("ingesting twice"))).toContain("ok")
  })
})

describe("zip writer", () => {
  test("a zipped package reads back with Python's zipfile and the same bytes", async () => {
    const { deps } = await doubleDeps()
    const o = await make({ deps })
    if (o.kind !== "exported") throw new Error(o.kind)
    const out = join(deps.config.workspace, "dist.zip")
    zipDirectory(o.dir, out, "pkg/")
    const r = spawnSync("python", ["-I", "-c", `import zipfile,sys; z=zipfile.ZipFile(r'${out}'); assert z.testzip() is None; print(len(z.namelist()), z.read('pkg/4-prompt/title.txt').decode().strip())`], { encoding: "utf8" })
    expect(r.stderr).toBe("")
    expect(r.stdout.trim()).toBe(`${listFiles(o.dir).files.length} FIXTURE widget seat`)
    expect(readdirSync(deps.config.workspace)).toContain("dist.zip")
    expect(Task.open(join(paths(deps.config).work, o.id)).state.phase).toBe("done")
  })
})
