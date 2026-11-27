import { randomBytes } from "node:crypto"
import { resolve } from "node:path"
import { dockerCli, exec, type RunResult } from "./freecad/runner"
import type { TaskType } from "./types"
import { bound, nowIso, readJson, writeJson } from "./util"

export interface BoxRun {
  /** Command and arguments inside the box. An argument array: nothing is joined into a host shell string. */
  argv: string[]
  /** Host folder to container path. */
  mounts: { host: string; box: string; readonly?: boolean }[]
  workdir?: string
  timeoutS: number
}

/** A task's box: the pinned image, network off, the task's CPU and memory, a fresh container every time. */
export interface Box {
  /** True for test doubles: nothing they produce may reach submit/. */
  synthetic: boolean
  run(req: BoxRun): Promise<RunResult>
  /** The digest of the image that would run, or undefined if it is not on this machine. */
  digest(): Promise<string | undefined>
}

export function boxArgs(type: TaskType, req: BoxRun, name: string): string[] {
  return [
    "run", "--rm", "--name", name,
    "--network", "none",
    "--cpus", String(type.cpus), "--memory", type.memory, "--pids-limit", "1024",
    "--pull", "never",
    ...req.mounts.flatMap((m) => ["-v", `${resolve(m.host)}:${m.box}${m.readonly ? ":ro" : ""}`]),
    ...(req.workdir ? ["-w", req.workdir] : []),
    "--entrypoint", req.argv[0]!,
    type.image,
    ...req.argv.slice(1),
  ]
}

export function dockerBox(type: TaskType): Box {
  const docker = (args: string[], timeoutMs: number, onTimeout?: () => void) => {
    const cli = dockerCli()
    return exec(cli.cmd, args, { env: cli.env, timeoutMs, onTimeout })
  }
  return {
    synthetic: false,
    async run(req) {
      const name = `zr1-${randomBytes(6).toString("hex")}`
      const e = await docker(boxArgs(type, req, name), req.timeoutS * 1000, () => void docker(["kill", name], 30_000))
      const out = bound(e.stdout, 60_000)
      const err = bound(e.stderr + (e.spawnError ? `\n[spawn error] ${e.spawnError}` : ""), 30_000)
      return {
        ok: e.code === 0 && !e.timedOut && !e.spawnError,
        exitCode: e.code,
        stdout: out.text,
        stderr: err.text,
        timedOut: e.timedOut,
        durationMs: e.durationMs,
        truncated: out.truncated || err.truncated,
        runner: "docker",
      }
    },
    async digest() {
      const e = await docker(["image", "inspect", "--format", "{{json .RepoDigests}}", type.image], 20_000)
      if (e.code !== 0) return undefined
      const want = type.image.split("@")[1]
      const have = (JSON.parse(e.stdout) as string[]).map((d) => d.split("@")[1]!)
      return have.find((d) => d === want) ?? have[0]
    },
  }
}

/** The digest the build screen recorded must be the one that runs. */
export async function digestProblem(type: TaskType, box: Box): Promise<string | undefined> {
  const want = type.image.split("@")[1]
  const have = await box.digest()
  if (!have) return `image ${type.image} is not on this machine; run: zeericks1 setup`
  return have === want ? undefined : `image digest ${have} is not the platform's ${want}`
}

export interface SmokeResult {
  ok: boolean
  /** Passed earlier on this same image digest; not run again. */
  recorded?: string
  run?: RunResult
}

/**
 * A board's smoke test takes minutes and an image pinned by digest does not change, so a pass is recorded once per
 * image and reused. A failure is never recorded. Test doubles record nothing.
 */
export async function smokeTest(type: TaskType, box: Box, recordFile?: string, force = false): Promise<SmokeResult> {
  const record = (recordFile ? readJson<Record<string, string>>(recordFile) : undefined) ?? {}
  if (!force && !box.synthetic && record[type.image]) return { ok: true, recorded: record[type.image] }
  const once = () => box.run({ argv: ["bash", "-c", `mkdir -p /app && cd /app && ${type.smoke}`], mounts: [], timeoutS: 900 })
  // Seen on mtb-psoc6: the same image passes and fails on identical input (a `grep -q` under pipefail). Up to three tries.
  let run = await once()
  for (let attempt = 1; attempt < 3 && !run.ok && !run.timedOut; attempt++) run = await once()
  if (run.ok && recordFile && !box.synthetic) writeJson(recordFile, { ...record, [type.image]: nowIso() })
  return { ok: run.ok, run }
}
