import { existsSync, mkdirSync } from "node:fs"
import { join } from "node:path"
import { appendLine, nowIso, readJson, writeJson } from "./util"

export type Phase = "idea" | "author" | "check" | "review" | "repair" | "export" | "done" | "stopped"

export interface TaskState {
  id: string
  type: string
  created: string
  topic?: string
  ai_authored: true
  /** Any input (model, box, corpus) was a test double. Such packages never reach submit/. */
  fixture_run: boolean
  /** The one self-review and improvement has been done. */
  improved?: boolean
  brief_confirmed: boolean
  phase: Phase
  /** Ideas used: cards judged. */
  ideas: number
  /** The current idea has had its one revision. */
  revised?: boolean
  /** The judge accepted the current card. */
  card_passed: boolean
  rejected: { idea: string; why: string[] }[]
  /** The tasker has had its build session for the current card. */
  authored: boolean
  repairs: number
  /** Model calls spent: agent steps plus review calls. */
  calls: number
  tokens: { input: number; output: number; reasoning: number; cacheRead: number }
  /** Tokens of the idea judge and the reviews. */
  review_tokens: number
  cost: number
  minutes: number
  /** What the next repair session has to fix. */
  findings: string[]
  stopped?: string
}

/** A work/<id> directory: state.json (atomic), journal.jsonl (append only), the box and the desk beside them. */
export class Task {
  state!: TaskState
  constructor(readonly root: string) {}

  path = (...p: string[]) => join(this.root, ...p)
  get package() {
    return this.path("box", "package")
  }

  static create(root: string, init: Pick<TaskState, "id" | "type" | "topic" | "brief_confirmed">): Task {
    const t = new Task(root)
    mkdirSync(root, { recursive: true })
    t.state = {
      ...init,
      created: nowIso(),
      ai_authored: true,
      fixture_run: false,
      phase: "idea",
      ideas: 0,
      card_passed: false,
      rejected: [],
      authored: false,
      review_tokens: 0,
      repairs: 0,
      calls: 0,
      tokens: { input: 0, output: 0, reasoning: 0, cacheRead: 0 },
      cost: 0,
      minutes: 0,
      findings: [],
    }
    t.save()
    t.journal("task.created", { id: init.id, type: init.type, topic: init.topic })
    return t
  }

  static open(root: string): Task {
    const t = new Task(root)
    const s = existsSync(join(root, "state.json")) ? readJson<TaskState>(join(root, "state.json")) : undefined
    if (!s?.type) throw new Error(`no task at ${root} (tasks made by the old seven-stage pipeline cannot be resumed)`)
    t.state = { ...s, ideas: s.ideas ?? 0, card_passed: s.card_passed ?? s.authored, rejected: s.rejected ?? [], review_tokens: s.review_tokens ?? 0 }
    return t
  }

  save() {
    writeJson(this.path("state.json"), this.state)
  }

  journal(event: string, data: Record<string, unknown> = {}) {
    appendLine(this.path("journal.jsonl"), JSON.stringify({ at: nowIso(), event, ...data }))
  }
}
