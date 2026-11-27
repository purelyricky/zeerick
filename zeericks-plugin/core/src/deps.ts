import { spawnSync } from "node:child_process"
import { dockerBox, type Box } from "./box"
import type { Config } from "./config"
import { appTasker, type Tasker } from "./desk/session"
import { dockerAvailable, INSTALL_MESSAGE } from "./freecad/runner"
import { appModel, GeneratorUnavailable, makeGenerator, metered, type Generator } from "./generator"
import { makeJev, type Jev } from "./jev/adapter"
import { extractCards, worthReading, type CardsReport } from "./research/cards"
import { makeEmbedder } from "./research/embed"
import { makeStore } from "./research/store"
import { ResearchTools } from "./research/tools"
import { readStatus, type StatusFile } from "./status"
import type { TaskType } from "./types"

export type Capability = "research" | "box" | "generator"

/** Everything `make` may use. Real runs build it with buildDeps(); tests inject doubles. */
export interface Deps {
  config: Config
  tools?: ResearchTools
  jev: Jev
  /** The model for the independent reviews (text only, no tools). A real run's generator also reports `calls()`. */
  generator?: Generator & { calls?: () => number }
  /** The agent. */
  tasker?: Tasker
  /** provider/model the tasker runs on. */
  model?: string
  box?: (type: TaskType) => Box
  /** The box is a test double. */
  boxIsSynthetic?: boolean
  status: StatusFile
  /** Real runs require passed selftests before `make` starts. */
  requireVerified: boolean
  /** Host programs the studio needs: name -> why it is unusable, if it is. */
  hostTools?: Record<string, string | undefined>
  /** Why each capability is missing, when it is. */
  missing: Partial<Record<Capability, string>>
}

const hostTool = (cmd: string) => (spawnSync(cmd, ["--version"], { encoding: "utf8", shell: false }).status === 0 ? undefined : `${cmd} not found on PATH`)

export async function buildDeps(config: Config, env: Record<string, string | undefined> = process.env): Promise<Deps> {
  const missing: Deps["missing"] = {}
  let tools: ResearchTools | undefined
  try {
    tools = new ResearchTools(config, makeStore(config, env), makeEmbedder(config, env))
  } catch (e) {
    missing.research = (e as Error).message
  }
  let generator: Generator | undefined
  let model: string | undefined
  try {
    generator = metered(makeGenerator(config, env))
    model = appModel(config, env).model
  } catch (e) {
    missing.generator = e instanceof GeneratorUnavailable ? e.message : (e as Error).message
  }
  const hasDocker = await dockerAvailable()
  if (!hasDocker) missing.box = `Docker is not reachable; ${INSTALL_MESSAGE}`
  return {
    config,
    tools,
    jev: makeJev(config),
    generator,
    tasker: appTasker,
    model,
    box: hasDocker ? dockerBox : undefined,
    status: readStatus(config),
    requireVerified: true,
    hostTools: { python: hostTool("python"), uv: hostTool("uv") },
    missing,
  }
}

/** True if any dependency in use is a test double. Packages built with doubles can never reach submit/. */
export const usesDoubles = (d: Deps) => Boolean(d.tasker?.synthetic || d.generator?.synthetic || d.tools?.store.synthetic || d.boxIsSynthetic)

/** At most `perQuery` unread passages per query, so one topic costs a handful of model calls. */
export function ruleReader(config: Config, tools: ResearchTools, generator: Generator, perQuery = 10) {
  return async (queries: string[], log?: (line: string) => void) => {
    const chunks = new Map<string, Awaited<ReturnType<ResearchTools["passages"]>>[number]>()
    for (const q of queries) for (const c of (await tools.passages(q, perQuery * 2)).filter(worthReading).slice(0, perQuery)) chunks.set(c.id, c)
    const report: CardsReport = await extractCards({ config, chunks: [...chunks.values()], generator, store: tools.store, embedder: tools.embedder, log })
    await tools.store.settle?.("rules")
    return report
  }
}
