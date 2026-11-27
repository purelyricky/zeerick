import { paths, type Config } from "./config"
import { nowIso, readJson, writeJson } from "./util"

export const MARKERS = ["freecad", "jev", "research", "make"] as const
export type Marker = (typeof MARKERS)[number]
export type MarkerState = "pending" | "verified" | "failed"

export interface MarkerRecord {
  state: MarkerState
  at: string
  command: string
  detail?: string
}

export type StatusFile = Record<Marker, MarkerRecord>

const initial = (): StatusFile =>
  Object.fromEntries(
    MARKERS.map((m) => [m, { state: "pending", at: nowIso(), command: "initial", detail: "never checked" }]),
  ) as StatusFile

export function readStatus(config: Config): StatusFile {
  return { ...initial(), ...(readJson<Partial<StatusFile>>(paths(config).status) ?? {}) }
}

/**
 * Only selftest.ts mints this. Everything else can write `pending` or `failed`, never `verified`
 * (DEFERRED.md: only a passing selftest may set verified, never by hand or from a fixture test).
 */
const SELFTEST_AUTHORITY = Symbol("selftest-authority")
export type SelftestAuthority = typeof SELFTEST_AUTHORITY
export const selftestAuthority = (): SelftestAuthority => SELFTEST_AUTHORITY

export function setMarker(
  config: Config,
  marker: Marker,
  state: MarkerState,
  command: string,
  detail?: string,
  authority?: SelftestAuthority,
) {
  if (state === "verified" && authority !== SELFTEST_AUTHORITY)
    throw new Error(`refusing to mark ${marker} verified: only a passing selftest may do that`)
  const status = readStatus(config)
  status[marker] = { state, at: nowIso(), command, ...(detail ? { detail } : {}) }
  writeJson(paths(config).status, status)
  return status[marker]
}

export function formatStatus(status: StatusFile): string {
  return MARKERS.map((m) => {
    const r = status[m]
    return `${m.padEnd(9)} ${r.state.padEnd(9)} ${r.at}  ${r.command}${r.detail ? `  - ${r.detail}` : ""}`
  }).join("\n")
}
