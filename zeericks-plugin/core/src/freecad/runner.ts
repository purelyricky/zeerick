import { spawn } from "node:child_process"
import { randomBytes } from "node:crypto"
import { existsSync } from "node:fs"
import { delimiter, dirname, join, relative, resolve, isAbsolute, sep } from "node:path"
import type { Config } from "../config"
import { bound } from "../util"

export interface RunRequest {
  /** Script path. Must live inside `workdir`. */
  script: string
  /** Argument array. Never joined into a shell string. Paths are relative to `workdir`. */
  args: string[]
  timeoutS: number
  /** Directory the job reads and writes. Mounted at /work for docker, cwd for local. */
  workdir: string
  /** Extra environment. Values that are paths must be relative to `workdir` (cwd is workdir in both runners). */
  env?: Record<string, string>
}

export interface RunResult {
  ok: boolean
  exitCode: number | null
  stdout: string
  stderr: string
  timedOut: boolean
  durationMs: number
  truncated: boolean
  runner: string
}

export interface RunnerInfo {
  kind: string
  version?: string
  image?: string
  digest?: string
  detail?: string
}

export interface FreecadRunner {
  kind: "docker" | "local" | "fake"
  /** True for test doubles. Anything built with a synthetic runner can never be exported to submit/. */
  synthetic: boolean
  run(req: RunRequest): Promise<RunResult>
  info(): Promise<RunnerInfo>
}

/** The one function the rest of the code calls. It does not know which runner is behind it. */
export type RunFreecad = (script: string, args: string[], timeoutS: number, workdir: string, env?: Record<string, string>) => Promise<RunResult>

export class RunnerUnavailable extends Error {}

const MAX_STREAM = 200_000

interface Exec {
  code: number | null
  stdout: string
  stderr: string
  timedOut: boolean
  durationMs: number
  spawnError?: string
}

/** Spawn with an argument array, a timeout and bounded capture. */
export function exec(cmd: string, args: string[], opts: { timeoutMs: number; cwd?: string; env?: Record<string, string>; onTimeout?: () => void }): Promise<Exec> {
  return new Promise((resolveP) => {
    const started = Date.now()
    let stdout = ""
    let stderr = ""
    let timedOut = false
    let settled = false
    const child = spawn(cmd, args, { cwd: opts.cwd, env: { ...process.env, ...opts.env }, windowsHide: true, shell: false })
    const finish = (r: Partial<Exec>) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolveP({ code: null, stdout, stderr, timedOut, durationMs: Date.now() - started, ...r })
    }
    const timer = setTimeout(() => {
      timedOut = true
      opts.onTimeout?.()
      if (process.platform === "win32" && child.pid) spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], { windowsHide: true })
      else child.kill("SIGKILL")
    }, opts.timeoutMs)
    child.stdout.on("data", (d) => (stdout.length < MAX_STREAM * 2 ? (stdout += d.toString()) : undefined))
    child.stderr.on("data", (d) => (stderr.length < MAX_STREAM * 2 ? (stderr += d.toString()) : undefined))
    child.on("error", (e) => finish({ spawnError: e.message }))
    child.on("close", (code) => finish({ code }))
  })
}

/**
 * The docker client. Docker Desktop's per-user Windows install is often not on PATH, and its credential helper sits
 * beside it, so that folder is also added to PATH for the child.
 */
export function dockerCli(env: Record<string, string | undefined> = process.env): { cmd: string; env: Record<string, string> } {
  const pathKey = Object.keys(env).find((k) => k.toLowerCase() === "path") ?? "PATH"
  const onPath = (env[pathKey] ?? "").split(delimiter).some((d) => d && (existsSync(join(d, "docker")) || existsSync(join(d, "docker.exe"))))
  if (onPath) return { cmd: "docker", env: {} }
  const found = [
    env.ZEERICKS1_DOCKER,
    env.LOCALAPPDATA && join(env.LOCALAPPDATA, "Programs", "DockerDesktop", "resources", "bin", "docker.exe"),
    env.ProgramFiles && join(env.ProgramFiles, "Docker", "Docker", "resources", "bin", "docker.exe"),
  ].find((f): f is string => Boolean(f) && existsSync(f!))
  return found ? { cmd: found, env: { [pathKey]: `${env[pathKey] ?? ""}${delimiter}${dirname(found)}` } } : { cmd: "docker", env: {} }
}

const docker = (args: string[], opts: Parameters<typeof exec>[2]) => {
  const cli = dockerCli()
  return exec(cli.cmd, args, { ...opts, env: { ...cli.env, ...opts.env } })
}

function toResult(runner: string, e: Exec): RunResult {
  const out = bound(e.stdout, MAX_STREAM)
  const err = bound(e.stderr + (e.spawnError ? `\n[spawn error] ${e.spawnError}` : ""), MAX_STREAM)
  return {
    ok: e.code === 0 && !e.timedOut && !e.spawnError,
    exitCode: e.code,
    stdout: out.text,
    stderr: err.text,
    timedOut: e.timedOut,
    durationMs: e.durationMs,
    truncated: out.truncated || err.truncated,
    runner,
  }
}

function insideWorkdir(req: RunRequest) {
  // A relative script path is relative to the workdir (that is how the pipeline names it), not to this process's cwd.
  const rel = relative(resolve(req.workdir), resolve(req.workdir, req.script))
  if (rel.startsWith("..") || isAbsolute(rel)) throw new Error(`script ${req.script} is outside workdir ${req.workdir}`)
  return rel.split(sep).join("/")
}

const argsEnv = (req: RunRequest) => ({ ...req.env, ZR_ARGS: JSON.stringify(req.args) })

export function localRunner(config: Config): FreecadRunner {
  const cmd = config.freecadcmd_path
  return {
    kind: "local",
    synthetic: false,
    async run(req) {
      const rel = insideWorkdir(req)
      // Arguments go through ZR_ARGS (JSON) as well as argv: FreeCAD's CLI does not guarantee argv passthrough.
      return toResult("local", await exec(cmd, [rel, ...req.args], { timeoutMs: req.timeoutS * 1000, cwd: req.workdir, env: argsEnv(req) }))
    },
    async info() {
      const e = await exec(cmd, ["--version"], { timeoutMs: 20000 })
      const text = (e.stdout + e.stderr).trim()
      return { kind: "local", version: /(\d+\.\d+\.\d+)/.exec(text)?.[1], detail: e.spawnError ?? (text.split("\n")[0] || undefined) }
    },
  }
}

/** Offline, resource-capped container run. The entrypoint is overridden so the image's own default cannot interfere. */
export function dockerRunArgs(image: string, req: RunRequest, name: string, relScript: string): string[] {
  return [
    "run", "--rm", "--name", name,
    "--network", "none", "--cpus", "2", "--memory", "4g",
    "-v", `${resolve(req.workdir)}:/work`, "-w", "/work",
    "-e", "ZR_ARGS", "-e", "HOME=/tmp", ...Object.keys(req.env ?? {}).flatMap((k) => ["-e", k]),
    "--entrypoint", "freecadcmd",
    image, `/work/${relScript}`, ...req.args,
  ]
}

export function dockerRunner(config: Config): FreecadRunner {
  const image = config.freecad_image
  return {
    kind: "docker",
    synthetic: false,
    async run(req) {
      const rel = insideWorkdir(req)
      const name = `zr1-${randomBytes(6).toString("hex")}`
      const args = dockerRunArgs(image, req, name, rel)
      return toResult(
        "docker",
        await docker(args, {
          timeoutMs: req.timeoutS * 1000,
          env: argsEnv(req),
          onTimeout: () => void docker(["kill", name], { timeoutMs: 30000 }),
        }),
      )
    },
    async info() {
      const ver = await docker(["run", "--rm", "--network", "none", "--entrypoint", "freecadcmd", image, "--version"], { timeoutMs: 120000 })
      const insp = await docker(["image", "inspect", "--format", "{{index .RepoDigests 0}}", image], { timeoutMs: 20000 })
      const text = (ver.stdout + ver.stderr).trim()
      return {
        kind: "docker",
        image,
        version: /(\d+\.\d+\.\d+)/.exec(text)?.[1],
        digest: insp.code === 0 ? insp.stdout.trim() : undefined,
        detail: ver.spawnError ?? (text.split("\n")[0] || undefined),
      }
    },
  }
}

export async function dockerAvailable() {
  const e = await docker(["version", "--format", "{{.Server.Version}}"], { timeoutMs: 15000 })
  return e.code === 0 && !e.spawnError
}

export async function localAvailable(config: Config) {
  const e = await exec(config.freecadcmd_path, ["--version"], { timeoutMs: 20000 })
  return e.code === 0 && !e.spawnError
}

export const INSTALL_MESSAGE =
  "install Docker Desktop (default, pulls " +
  "ghcr.io/talentrator/dop-desktop:freecad-1.1) or FreeCAD 1.1.4 and set freecad_runner to docker or local"

/** Config setting wins. If unset: Docker first, then a local freecadcmd, otherwise stop with an install message. */
export async function resolveRunner(config: Config): Promise<FreecadRunner> {
  if (config.freecad_runner === "docker") return (await dockerAvailable()) ? dockerRunner(config) : fail("docker was requested but is not reachable")
  if (config.freecad_runner === "local") return (await localAvailable(config)) ? localRunner(config) : fail(`local freecadcmd (${config.freecadcmd_path}) was requested but not found`)
  if (await dockerAvailable()) return dockerRunner(config)
  if (await localAvailable(config)) return localRunner(config)
  return fail("no Docker and no local freecadcmd found")
}

function fail(why: string): never {
  throw new RunnerUnavailable(`${why}; ${INSTALL_MESSAGE}`)
}

export const toRunFreecad =
  (runner: FreecadRunner): RunFreecad =>
  (script, args, timeoutS, workdir, env) =>
    runner.run({ script, args, timeoutS, workdir, env })

/** Test double. Returns canned results; builds no geometry. Always synthetic. */
export function fakeRunner(handler: (req: RunRequest) => Partial<RunResult> | Promise<Partial<RunResult>>): FreecadRunner {
  return {
    kind: "fake",
    synthetic: true,
    async run(req) {
      const r = await handler(req)
      return { ok: true, exitCode: 0, stdout: "", stderr: "", timedOut: false, durationMs: 1, truncated: false, runner: "fake", ...r }
    },
    async info() {
      return { kind: "fake", version: "synthetic", detail: "test double, no geometry" }
    },
  }
}
