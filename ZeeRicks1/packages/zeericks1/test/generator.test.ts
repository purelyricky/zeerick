import { describe, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { defaults } from "../src/config"
import { appModel, GeneratorUnavailable, makeGenerator, type RunApp } from "../src/generator"

// The app is replaced by a stand-in here: no model is called and nothing leaves the machine.

function setup(recent?: { providerID: string; modelID: string }, variant?: string) {
  const workspace = mkdtempSync(join(tmpdir(), "zr1-gen-"))
  mkdirSync(join(workspace, ".opencode", "agent"), { recursive: true })
  writeFileSync(join(workspace, ".opencode", "agent", "zeericks1-generator.md"), "stand-in")
  const state = mkdtempSync(join(tmpdir(), "zr1-state-"))
  mkdirSync(join(state, "zeericks1"))
  if (recent)
    writeFileSync(join(state, "zeericks1", "model.json"), JSON.stringify({ recent: [recent], variant: variant ? { [`${recent.providerID}/${recent.modelID}`]: variant } : {} }))
  return { config: defaults(workspace), env: { XDG_STATE_HOME: state } }
}

const noFetch = async () => {
  throw new Error("the app generator must not call an API directly")
}

const replying = (events: unknown[], code = 0): RunApp => async () => ({ code, stdout: events.map((e) => JSON.stringify(e)).join("\n") + "\n", stderr: "" })

describe("app generator", () => {
  test("follows the TUI's last used model and variant; zeericks1.json wins", () => {
    const { config, env } = setup({ providerID: "openai", modelID: "gpt-x" }, "high")
    expect(appModel(config, env)).toEqual({ model: "openai/gpt-x#high", from: "tui" })
    expect(appModel({ ...config, generator: { kind: "app", model: "ollama/llama" } }, env)).toEqual({ model: "ollama/llama", from: "config" })
  })

  test("never picks a hosted OpenCode model on its own, and says what to do with no model", () => {
    for (const providerID of ["opencode", "opencode-go"]) {
      const { config, env } = setup({ providerID, modelID: "free" })
      expect(() => makeGenerator(config, env, noFetch)).toThrow(GeneratorUnavailable)
      expect(() => appModel(config, env)).toThrow("/models")
    }
    const none = setup()
    expect(() => makeGenerator(none.config, none.env, noFetch)).toThrow("/connect")
  })

  test("sends the prompt on stdin under the tool-less agent and joins the text events", async () => {
    const { config, env } = setup({ providerID: "openai", modelID: "gpt-x" })
    const seen: { args: string[]; input: string; cwd: string }[] = []
    const run: RunApp = async (args, input, cwd) => {
      seen.push({ args, input, cwd })
      return replying([{ type: "step_start" }, { type: "text", part: { text: '{"ok":' } }, { type: "text", part: { text: "true}" } }])(args, input, cwd)
    }
    const g = makeGenerator(config, env, noFetch, run)
    expect(g.kind).toBe("app:openai/gpt-x")
    expect(g.synthetic).toBe(false)
    expect(await g.complete({ system: "RULES", user: "x".repeat(100_000) })).toBe('{"ok":true}')
    expect(seen[0]!.args).toEqual(["run", "--agent", "zeericks1-generator", "--model", "openai/gpt-x", "--format", "json", "--archived", "--title", "zeericks1 make"])
    expect(seen[0]!.input).toContain("RULES")
    expect(seen[0]!.input.length).toBeGreaterThan(100_000)
    expect(seen[0]!.cwd).toBe(config.workspace)
  })

  test("an error event, a failed exit or an empty reply is an error, never an answer", async () => {
    const { config, env } = setup({ providerID: "openai", modelID: "gpt-x" })
    const ask = (run: RunApp) => makeGenerator(config, env, noFetch, run).complete({ system: "s", user: "u" })
    await expect(ask(replying([{ type: "error", error: { message: "token expired" } }], 1))).rejects.toThrow("token expired")
    await expect(ask(replying([{ type: "text", part: { text: "half" } }], 1))).rejects.toThrow("exit 1")
    await expect(ask(replying([]))).rejects.toThrow("empty reply")
  })
})
