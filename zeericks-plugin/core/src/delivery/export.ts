import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import type { ReturnForm, TaskType } from "../types"
import { nowIso, sha256 } from "../util"
import type { Findings } from "./checks"
import { pack, unpack } from "./layout"
import { isWrong, listFiles, packageHash, readDeclaration, uploadFiles, wrongName, type Declaration } from "./package"
import type { Rehearsal } from "./rehearsal"
import type { Review } from "./review"

export const HARNESS = { name: "zeericks1", version: "0.2.0" }

export class ExportRefused extends Error {}

export interface ExportInput {
  type: TaskType
  form: ReturnForm
  id: string
  /** The package at its form paths. */
  root: string
  /** submit/<task>/: only what is uploaded, plus README.txt. */
  out: string
  /** The studio's record: form.json, CHECK.md, evidence, manifest. */
  record: string
  rehearsal: Rehearsal
  rehearsalDir: string
  checks: Findings
  review?: Review
  /** Anything built with a test double: marked, and never in submit/. */
  fixture: boolean
  briefConfirmed: boolean
  journal?: string
  tools?: Record<string, unknown>
}

const text = (root: string, rel: string) => readFileSync(join(root, rel), "utf8")

/** The value and proof of every builder field. A missing value or proof refuses the export. */
export function fillForm(x: Pick<ExportInput, "type" | "form" | "root" | "rehearsal">, d: Declaration) {
  const { root, rehearsal: r } = x
  const built = (who: string) => {
    const s = r.runs.find((s) => s.who === who && s.step === "compile")
    return s ? `; built: ${s.command} -> exit ${s.exit}` : ""
  }
  const files = uploadFiles(root)
  const ran = (who: string, step: "build" | "grade") => {
    const s = r.runs.find((s) => s.who === who && s.step === step)
    return s ? `${s.command} -> exit ${s.exit} (${s.seconds} s)` : undefined
  }
  const unused = (path: string, field: string) => {
    const why = d.not_used[path] ?? d.not_used[field]
    return why ? `not used: ${why}` : undefined
  }
  const wrongs = files.filter(isWrong)
  const fields = x.form.fields.map((f) => {
    const path = typeof f.path === "string" ? f.path : f.path[0]!
    let value: unknown
    let proof: string | undefined
    switch (f.field) {
      case "task files": {
        const list = files.filter((n) => n.startsWith("environment/data/task/"))
        value = list.length ? list : unused(path, f.field)
        proof = list.length ? `listed inside the box at /app/data/task/: ${r.inbox.join(", ")}` : "NOT RUN: no task files"
        break
      }
      case "setup hook":
      case "teardown hook":
        value = files.includes(path) ? path : unused(path, f.field)
        proof = files.includes(path) ? ran("gold", "build") : "NOT RUN: not used"
        break
      case "title":
        value = existsSync(join(root, path)) ? text(root, path).trim() : undefined
        proof = "NOT RUN: text, not executable; present"
        break
      case "context":
      case "prompt":
        value = files.includes(path) ? path : unused(path, f.field)
        proof = files.includes(path) ? "NOT RUN: text, not executable; passed the studio's leak and path checks" : "NOT RUN: not used"
        break
      case "steps":
        value = files.includes(path) ? { note: path, box_5_1: "references/steps-5.1.txt" } : undefined
        proof = `NOT RUN: text; ${d.checks.length} step line(s), names equal the reward.json check names`
        break
      case "answer paths":
        value = x.type.family === "cad" ? x.type.answer_paths : d.answer
        proof = ran("gold", "build")
        break
      case "correct answer":
        value = files.includes(path) ? path : undefined
        proof = ran("gold", "build") && `${ran("gold", "build")}${built("gold")}; graded: ${ran("gold", "grade")}; reward ${r.rewards.gold?.reward}`
        break
      case "common mistakes":
        value = wrongs.length ? wrongs : undefined
        proof = wrongs.length ? wrongs.map((w) => `${wrongName(w)}${built(wrongName(w))}: ${ran(wrongName(w), "grade")}; reward ${r.rewards[wrongName(w)]?.reward}, failed [${r.rewards[wrongName(w)]?.info.failed.join(", ")}]`).join(" | ") : undefined
        break
      case "verifier files":
        value = files.filter((n) => n.startsWith("verifier/"))
        proof = (x.type.family === "cad" ? ["gold", "missing", "unopenable", "faked"] : ["gold", "missing", "empty", "faked"]).map((w) => `${w}: exit ${r.runs.find((s) => s.who === w && s.step === "grade")?.exit}, reward ${r.rewards[w]?.reward}`).join(" | ")
        break
      case "scored steps":
        value = d.checks.map((c) => ({ statement: c.statement, checked_by: "a check in your report", check: c.name, mistakes_that_get_it_wrong: Object.entries(d.mistakes).filter(([, m]) => m.fails.includes(c.name)).map(([k]) => k) }))
        proof = `each name is in reward.json info.checks; ${ran("gold", "grade")}`
        break
      case "handoff for taskers":
        value = existsSync(join(root, path)) ? path : undefined
        proof = "NOT RUN: text, not executable; present"
        break
      default:
        value = unused(path, f.field)
        proof = "NOT RUN: unknown field"
    }
    return { ...f, value: value ?? null, proof: proof ?? null }
  })
  const holes = fields.flatMap((f) => [
    ...(f.value === null || f.value === "" ? [`${f.field}: no value`] : []),
    ...(f.proof === null ? [`${f.field}: no proof`] : []),
  ])
  return { form: { ...x.form, fields }, holes }
}

export const README = "READ-ME-DO-NOT-UPLOAD.txt"

/** The one file in submit/ that is not submitted: what to put where. */
function readme(x: ExportInput, d: Declaration) {
  const has = (p: string) => existsSync(join(x.root, p))
  const answers = x.type.family === "cad" ? x.type.answer_paths : [d.answer!]
  return [
    "DO NOT UPLOAD THIS FILE. AI-authored (ZeeRicks1): nothing here says a human wrote the task.",
    "",
    "DO THIS ON SCREEN 5.2 OR EVERYTHING SCORES 0:",
    "  delete the default answer path /app/answer.txt",
    ...answers.map((a) => `  add  ${a}`),
    "",
    "WHAT TO PUT WHERE",
    has("environment/data/task") ? "  3.1  3-task-files/         upload all" : "  3.1  no task files",
    ...(has("hooks") ? ["  3.1  3-hooks/              the hidden before and after scripts"] : []),
    `  4.1  4-prompt/title.txt    paste as the title`,
    ...(has("agent/CONTEXT.md") ? ["  4.2  4-prompt/CONTEXT.md"] : []),
    "  4.3  4-prompt/PROMPT.md",
    "  5.1  5.1-steps/            paste paste-one-step-per-line.txt; steps.md is the references note",
    "  5.2  5.2-correct-answer/   gold.py (type: Python)",
    `       answer paths: ${answers.join("  and  ")} (see the top of this file)`,
    "  5.3  5.3-common-mistakes/  one upload each",
    "  5.4  5.4-verifier/         upload all",
    "",
    ...(x.type.family === "firmware" ? ["Never run on a board; the grader's serial input is assumed (/app/serial.log)."] : []),
    "Before pressing Run, make sure it does not submit for review on that account.",
    "",
  ].join("\n")
}

function checkMd(x: ExportInput, d: Declaration) {
  const r = x.rehearsal
  const line = (who: string) => {
    const g = r.rewards[who]
    return g ? `- ${who}: reward ${g.reward}${g.failure_category ? `, ${g.failure_category}` : ""}${g.info.failed.length ? `, failed ${g.info.failed.join(", ")}` : ""}` : ""
  }
  const estimate = x.review?.estimate
  return `# CHECK: ${x.id}

AI-authored package. ZeeRicks1 never contacted the platform and ran no model trials.
${x.fixture ? "\n**FIXTURE RUN. Test doubles were used. Do not upload.**\n" : ""}
## Run and passed
${x.type.family === "firmware" ? "Starter, gold and every wrong were created by their scripts and BUILT with the board's own command. Grading used SYNTHETIC serial transcripts written by the tasker, not output from a board.\n" : ""}Rehearsal of the exported bytes (hash ${r.hash.slice(0, 16)}) in image digest ${r.digest}, network off, fresh containers. Log: evidence/rehearsal.log.
${Object.keys(r.rewards).map(line).filter(Boolean).join("\n")}

## Reviewed by a model
${x.review ? Object.entries(x.review.replies).map(([k, v]) => `- ${k}: ${v.pass ? "pass" : "fail"}`).join("\n") : "- NOT RUN: off by the operator's choice. Nothing here has judged whether the task is a good one; test it online."}
${estimate === undefined ? "" : `The judge's own estimate of platform acceptance: ${estimate}%. Uncalibrated; only Verify and Run decide.`}

## NOT RUN
- The platform's Verify and its model runs. The team does these.
- How the platform starts gold.py and report.py and where it places verifier/: not shown on any screen. Rehearsed with python3 from /app and verifier/ in a random folder.
- The value of failure_category on a full pass is not documented; this grader writes null.
${x.type.family === "firmware" ? `- **Behaviour on hardware: never run.** hardware_verified is false.
- **verifier_input is assumed**: report.py reads ${x.type.serial_input}; how the bench hands serial text over has never been seen. Confirm it with the first Verify.
- Whether the obvious fix really fails on the board.` : `- Whether valid designs other than the one in evidence/alternate.py also pass.
- That the quoted requirement means what the task says: no engineer has read it.`}

${x.rehearsal.warnings.length ? `## Compiler warnings\n${x.rehearsal.warnings.map((w) => `- ${w}`).join("\n")}\n\n` : ""}${x.review?.blocking.length ? `## The self-review's open concerns (they did not block the hand-over)\n${x.review.blocking.map((b) => `- ${b}`).join("\n")}\n\n` : ""}## Look at before uploading
- ${x.briefConfirmed ? "The operator confirmed the platform brief is unchanged." : "**NOT CONFIRMED: read the brief on the platform again; briefs change.**"}
- The deciding step: ${d.deciding_step}
${d.standard ? `- The standard: ${d.standard.name} (${d.standard.revision}), ${d.standard.clause}: "${d.standard.quote}". Open it and check.` : d.numbers.filter((n) => n.origin === "document").map((n) => `- Unverified number ${n.name} = ${n.value} ${n.unit}: ${n.source}`).join("\n")}
- Before the first Run, confirm on the account used that Run does not submit for review. A standard account's screen says it does.
${[...x.checks.warnings, ...(x.review?.warnings ?? [])].map((w) => `- Warning: ${w}`).join("\n")}

## Paste results back
Save the Verify or Run message unchanged to a file, then:
\`zeericks1 task result ${x.id} --file FILE\` and \`zeericks1 task revise ${x.id}\`.
After editing any uploaded file: \`zeericks1 task check ${x.id}\`.
`
}

/** Refused unless the rehearsal passed on exactly these bytes. */
export function exportPackage(x: ExportInput): { dir: string; files: string[] } {
  if (!x.rehearsal.passed) throw new ExportRefused("export refused: the rehearsal did not pass")
  if (packageHash(x.root) !== x.rehearsal.hash) throw new ExportRefused("export refused: the files changed after the rehearsal; run it again")
  if (x.checks.blocking.length) throw new ExportRefused(`export refused: ${x.checks.blocking.join("; ")}`)
  const { declaration, problems } = readDeclaration(x.root)
  if (!declaration) throw new ExportRefused(`export refused: ${problems.join("; ")}`)
  const { form, holes } = fillForm(x, declaration)
  if (holes.length) throw new ExportRefused(`export refused: form.json is incomplete: ${holes.join("; ")}`)

  const staging = `${x.out}.staging`
  rmSync(staging, { recursive: true, force: true })
  pack(x.root, staging)
  const put = (base: string, rel: string, data: string | Uint8Array) => {
    mkdirSync(dirname(join(base, rel)), { recursive: true })
    writeFileSync(join(base, rel), data)
  }
  put(staging, "5.1-steps/paste-one-step-per-line.txt", declaration.checks.map((c) => c.statement.replace(/\s+/g, " ").trim()).join("\n") + "\n")
  put(staging, README, readme(x, declaration))
  if (x.fixture) put(staging, "DO-NOT-UPLOAD-FIXTURE-RUN.txt", "This package was built with a test double. It has not been run or reviewed and must never be uploaded.\n")

  // The staged files, put back at their form paths, must be byte for byte what was rehearsed.
  const back = `${x.out}.verify`
  rmSync(back, { recursive: true, force: true })
  unpack(staging, back)
  const same = packageHash(back) === x.rehearsal.hash
  rmSync(back, { recursive: true, force: true })
  if (!same) throw new ExportRefused("export refused: staged files differ from the rehearsed ones")

  // Everything is read before anything is replaced: x.root may live inside the record being rewritten.
  const kept = ["HANDOFF.md", "task.json", ...listFiles(x.root).files.filter((f) => /^evidence\/(alternate|starter|valid_[a-z0-9_]+|cheat_[a-z0-9_]+)\.py$|^evidence\/ideas\.json$|^evidence\/transcripts\/[a-z0-9_]+\.txt$/.test(f))].map((f): [string, Uint8Array] => [f, readFileSync(join(x.root, f))])
  rmSync(x.record, { recursive: true, force: true })
  for (const [f, data] of kept) put(x.record, f, data)
  put(x.record, "form.json", JSON.stringify({ ...form, ai_authored: true, rehearsal: { passed: true, hash: x.rehearsal.hash, digest: x.rehearsal.digest, at: x.rehearsal.at, rewards: x.rehearsal.rewards } }, null, 2) + "\n")
  put(x.record, "CHECK.md", checkMd(x, declaration))
  put(x.record, "evidence/rehearsal.log", readFileSync(join(x.rehearsalDir, "rehearsal.log")))
  put(x.record, "evidence/rehearsal.json", readFileSync(join(x.rehearsalDir, "rehearsal.json")))
  put(x.record, "evidence/checks.json", JSON.stringify(x.checks, null, 2))
  if (x.review) put(x.record, "evidence/review.json", JSON.stringify(x.review, null, 2))
  if (x.journal && existsSync(x.journal)) put(x.record, "evidence/journal.jsonl", readFileSync(x.journal))

  const uploaded = listFiles(staging).files.filter((f) => f !== README)
  put(
    x.record,
    "manifest.json",
    JSON.stringify(
      {
        task_id: x.id,
        type: x.type.id,
        label: "AI-authored",
        ai_authored: true,
        created: nowIso(),
        state: "checked",
        harness: HARNESS,
        fixture_run: x.fixture,
        platform_verified: false,
        brief_confirmed_unchanged: x.briefConfirmed,
        model_review: Boolean(x.review),
        ...(x.type.family === "firmware" ? { hardware_verified: false, verifier_input: "assumed", transcripts: "synthetic" } : {}),
        image: x.type.image,
        image_digest: x.rehearsal.digest,
        rehearsed_hash: x.rehearsal.hash,
        tools: x.tools ?? {},
        upload_files: Object.fromEntries(uploaded.map((f) => [f, { sha256: sha256(readFileSync(join(staging, f))), bytes: statSync(join(staging, f)).size }])),
      },
      null,
      2,
    ) + "\n",
  )

  rmSync(x.out, { recursive: true, force: true })
  mkdirSync(dirname(x.out), { recursive: true })
  cpSync(staging, x.out, { recursive: true })
  rmSync(staging, { recursive: true, force: true })
  return { dir: x.out, files: listFiles(x.out).files }
}
