import { appendFileSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs"
import { dirname, join } from "node:path"
import { historyFile, paths, type Config } from "./config"
import { history, ledger } from "./desk/server"
import { desksDir } from "./desk/session"
import type { TaskType } from "./types"

/** Task names are <type>-<number>-<date>-<time>, for example cad-3-20261126-2145. */
export function newTaskId(config: Config, type: TaskType, at = new Date()): string {
  const { work, submit } = paths(config)
  const names = [...[work, submit].flatMap((d) => (existsSync(d) ? readdirSync(d) : [])), ...history(config).map((h) => h.id)]
  const last = Math.max(0, ...names.map((n) => Number(new RegExp(`^${type.short}-(\\d+)-`).exec(n)?.[1] ?? 0)))
  const two = (n: number) => String(n).padStart(2, "0")
  return `${type.short}-${last + 1}-${at.getFullYear()}${two(at.getMonth() + 1)}${two(at.getDate())}-${two(at.getHours())}${two(at.getMinutes())}`
}

/** A folder a running server still holds cannot be removed on Windows; it goes the next time. */
function remove(path: string) {
  try {
    rmSync(path, { recursive: true, force: true })
  } catch {
    // held open
  }
}

function remember(config: Config, id: string) {
  const known = new Set(history(config).map((h) => h.id + h.idea))
  const mine = ledger(config).filter((e) => e.id === id && !known.has(e.id + e.idea))
  const lines = mine.length ? mine : history(config).some((h) => h.id === id) ? [] : [{ id, title: "unfinished", idea: "" }]
  if (!lines.length) return
  mkdirSync(dirname(historyFile(config)), { recursive: true })
  appendFileSync(historyFile(config), lines.map((l) => JSON.stringify(l)).join("\n") + "\n")
}

/**
 * Only when the operator sets `cleanup: true`; by default every file is kept in case something needs changing.
 * Then unfinished runs are deleted, and a finished one keeps only what `task check` and `task revise` need. Nothing in
 * submit/ is ever touched, and ideas are remembered first, so they are not made twice.
 */
export function cleanUp(config: Config, keep?: string): string[] {
  const work = paths(config).work
  if (!config.cleanup || !existsSync(work)) return []
  const removed: string[] = []
  for (const id of readdirSync(work)) {
    if (id === keep) continue
    const dir = join(work, id)
    if (existsSync(join(dir, "export.json"))) {
      const box = join(dir, "box")
      if (existsSync(box)) for (const name of readdirSync(box)) if (name !== "package") remove(join(box, name))
      for (const name of ["rehearsal", "desk", "session.jsonl", "desk.jsonl", "review-state.json", "best"]) remove(join(dir, name))
    } else {
      remember(config, id)
      remove(dir)
      removed.push(id)
    }
    remove(join(desksDir(), id))
  }
  return removed
}
