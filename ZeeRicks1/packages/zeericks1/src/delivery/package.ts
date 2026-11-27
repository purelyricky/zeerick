import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { sha256 } from "../util"

/**
 * The tasker's hand-in, at the paths of the return form. task.json is the tasker's own declaration (never uploaded):
 * what the reviewer then verifies by running and by looking it up in the library.
 */
export interface Declaration {
  idea: string
  deciding_step: string
  standard?: { doc_id: string; name: string; revision: string; clause: string; quote: string }
  second_source?: { doc_id: string; page: number; quote: string }
  /** "document": a vendor document, recorded with its source; the studio cannot verify it offline. */
  numbers: { name: string; value: number; unit: string; origin: "standard" | "brief" | "handout" | "document"; doc_id?: string; source?: string; quote?: string }[]
  /** Firmware: the folder the solver hands in, for example /app/mysketch/. */
  answer?: string
  checks: { name: string; statement: string }[]
  mistakes: Record<string, { summary: string; fails: string[] }>
  /** Form path or field name -> why it is not used. */
  not_used: Record<string, string>
}

const SKIP = /(^|\/)(__pycache__|\.DS_Store|Thumbs\.db)(\/|$)|\.pyc$|\.FCBak$/

/** Every file under root, as sorted forward-slash relative paths. Symbolic links are reported, never followed. */
export function listFiles(root: string, rel = ""): { files: string[]; links: string[] } {
  const files: string[] = []
  const links: string[] = []
  const dir = join(root, rel)
  if (!existsSync(dir)) return { files, links }
  for (const name of readdirSync(dir).sort()) {
    const r = rel ? `${rel}/${name}` : name
    if (SKIP.test(r)) continue
    const st = lstatSync(join(root, r))
    if (st.isSymbolicLink()) links.push(r)
    else if (st.isDirectory()) {
      const sub = listFiles(root, r)
      files.push(...sub.files)
      links.push(...sub.links)
    } else files.push(r)
  }
  return { files, links }
}

export const isWrong = (path: string) => /^references\/naive_[a-z0-9]+\.(py|txt)$/.test(path)

export const wrongName = (path: string) => path.replace(/^references\//, "").replace(/\.(py|txt)$/, "")

/** The files the team uploads, in screen order. */
export function isUploaded(path: string) {
  return (
    path.startsWith("environment/data/task/") ||
    path === "hooks/setup.sh" ||
    path === "hooks/teardown.sh" ||
    path === "title.txt" ||
    path === "agent/CONTEXT.md" ||
    path === "agent/PROMPT.md" ||
    path === "references/steps.md" ||
    path === "references/gold.py" ||
    isWrong(path) ||
    path.startsWith("verifier/")
  )
}

export const uploadFiles = (root: string) => listFiles(root).files.filter(isUploaded)

/** One hash over names and contents of everything uploaded. A single edited byte changes it. */
export const packageHash = (root: string) =>
  sha256(uploadFiles(root).map((f) => `${f} ${sha256(readFileSync(join(root, f)))}`).join("\n"))

export function readDeclaration(root: string): { declaration?: Declaration; problems: string[] } {
  const file = join(root, "task.json")
  if (!existsSync(file)) return { problems: ["task.json is missing"] }
  let d: Declaration
  try {
    d = JSON.parse(readFileSync(file, "utf8")) as Declaration
  } catch (e) {
    return { problems: [`task.json is not valid JSON: ${(e as Error).message}`] }
  }
  const p: string[] = []
  const text = (v: unknown) => typeof v === "string" && v.trim().length > 0
  if (!text(d.idea)) p.push("task.json: idea is empty")
  if (!text(d.deciding_step)) p.push("task.json: deciding_step is empty")
  if (!Array.isArray(d.numbers)) p.push("task.json: numbers must be a list")
  else for (const n of d.numbers) if (!text(n?.name) || !Number.isFinite(n?.value) || !["standard", "brief", "handout", "document"].includes(n?.origin)) p.push(`task.json: bad number ${JSON.stringify(n)}`)
  if (!Array.isArray(d.checks) || !d.checks.length) p.push("task.json: checks must be a non-empty list of {name, statement}")
  else for (const c of d.checks) if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(c?.name ?? "") || !text(c?.statement)) p.push(`task.json: bad check ${JSON.stringify(c)}`)
  if (!d.mistakes || typeof d.mistakes !== "object") p.push("task.json: mistakes must map each naive_x to {summary, fails}")
  else for (const [k, m] of Object.entries(d.mistakes)) if (!text(m?.summary) || !Array.isArray(m?.fails) || !m.fails.length) p.push(`task.json: mistakes.${k} needs a summary and the check names it fails`)
  d.not_used ??= {}
  return p.length ? { problems: p } : { declaration: d, problems: [] }
}
