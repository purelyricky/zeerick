import { existsSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { readJson } from "./util"

/** Everything the studio knows about a kind of task. It ships with the studio; `make` asks the operator for none of it. */
export interface TaskType {
  id: string
  /** Used in task names: <short>-<number>-<date>-<time>. */
  short: string
  family: "cad" | "firmware"
  title: string
  /** Pinned by the digest the task's own build screen recorded. */
  image: string
  image_download_gb: number
  cpus: number
  memory: string
  grade_timeout_s: number
  /** Command that proves the box works. */
  smoke: string
  /** Library domains this type searches. */
  domains: string[]
  /** CAD: the deciding fact must come from a design standard that is in the library. */
  requires_standard: boolean
  answer_paths: string[]
  reference_command: string
  failure_categories: string[]
  handout_extensions: string[]
  forbidden_handout_extensions: string[]
  /** Firmware: the box's build command, what a hand-in folder must hold, and where report.py is assumed to read serial text. */
  build?: string
  entry?: string
  answer_example?: string
  serial_input?: string
}

export interface FormField {
  screen: string
  field: string
  path: string | string[]
  required: boolean
  value: unknown
  proof: string | null
  note: string
}

export interface ReturnForm {
  type: string
  rules: string
  limits: { wrong_answers_min: number; wrong_answers_max: number | null; steps_max: number }
  fields: FormField[]
}

export const TYPES_DIR = fileURLToPath(new URL("../types/", import.meta.url))

export const typeDir = (id: string) => join(TYPES_DIR, id)

export const typeIds = (): string[] =>
  readdirSync(TYPES_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(TYPES_DIR, d.name, "type.json")))
    .map((d) => d.name)
    .sort()

/** "cad" is accepted for cad-freecad. Unknown names list what exists. */
export function loadType(name: string): TaskType {
  const id = name === "cad" ? "cad-freecad" : name
  const t = /^[a-z0-9-]+$/.test(id) ? readJson<TaskType>(join(typeDir(id), "type.json")) : undefined
  if (!t) throw new Error(`unknown task type ${name}; available: ${typeIds().join(", ")}`)
  return t
}

export const returnForm = (id: string): ReturnForm => readJson<ReturnForm>(join(typeDir(id), "return-form.json"))!
