import { createHash } from "node:crypto"
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs"
import { dirname } from "node:path"

export const sha256 = (data: string | Uint8Array) => createHash("sha256").update(data).digest("hex")

/** Stable JSON: sorted keys, so hashes do not depend on insertion order. */
export function stableStringify(value: unknown): string {
  const norm = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(norm)
      : v && typeof v === "object"
        ? Object.fromEntries(
            Object.entries(v as Record<string, unknown>)
              .filter(([, x]) => x !== undefined)
              .sort(([a], [b]) => (a < b ? -1 : 1))
              .map(([k, x]) => [k, norm(x)]),
          )
        : v
  return JSON.stringify(norm(value))
}

export const hashOf = (value: unknown) => sha256(stableStringify(value))

/** Write to a temp file in the same directory, then rename. Readers never see a half-written file. */
export function atomicWrite(path: string, data: string | Uint8Array) {
  mkdirSync(dirname(path), { recursive: true })
  const tmp = `${path}.${process.pid}.${Date.now()}.tmp`
  writeFileSync(tmp, data)
  renameSync(tmp, path)
}

export const writeJson = (path: string, value: unknown) => atomicWrite(path, JSON.stringify(value, null, 2) + "\n")

export function readJson<T>(path: string): T | undefined {
  if (!existsSync(path)) return undefined
  return JSON.parse(readFileSync(path, "utf8")) as T
}

export function appendLine(path: string, line: string) {
  mkdirSync(dirname(path), { recursive: true })
  appendFileSync(path, line + "\n")
}

export const nowIso = () => new Date().toISOString()

/** Bound a log string to `max` characters, keeping head and tail. */
export function bound(text: string, max = 20000): { text: string; truncated: boolean } {
  if (text.length <= max) return { text, truncated: false }
  const half = Math.floor(max / 2)
  return {
    text: text.slice(0, half) + `\n...[${text.length - max} chars truncated]...\n` + text.slice(-half),
    truncated: true,
  }
}

/** A required capability is missing. `make` prints this and stops; it never fabricates around it. */
export class Blocked extends Error {
  constructor(
    readonly stage: number,
    readonly capability: string,
    readonly detail: string,
  ) {
    super(`${stage ? `stage ${stage} ` : ""}blocked: ${capability} unavailable${detail ? ` (${detail})` : ""}`)
  }
}

/** A case or its evidence failed a "never guess" rule. Engineering failure, not a process failure. */
export class CaseRejected extends Error {}
