import { describe, expect, test } from "bun:test"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { PassThrough } from "node:stream"
import { initWorkspace } from "../src/init"
import { serveMcp } from "../src/mcp"
import { ingest } from "../src/research/ingest"
import { makeEmbedder } from "../src/research/embed"
import { makeStore } from "../src/research/store"
import { synthGenerator, synthWorkspace } from "./fixtures"

async function session(lines: object[]) {
  const ws = synthWorkspace()
  // A real local-file index on disk, built from the SYNTHETIC fixture corpus, like `research ingest` would build.
  await ingest({ config: ws.config, manifestPath: ws.manifest, store: makeStore(ws.config, {}), embedder: makeEmbedder(ws.config), generator: synthGenerator() })
  const input = new PassThrough()
  const output = new PassThrough()
  const replies: any[] = []
  output.on("data", (d) => String(d).split("\n").filter(Boolean).forEach((l) => replies.push(JSON.parse(l))))
  const done = serveMcp({ ...ws.config }, input as never, output as never)
  for (const l of lines) input.write(JSON.stringify(l) + "\n")
  input.end()
  await done
  await new Promise((r) => setTimeout(r, 20))
  return replies
}

describe("MCP server over a SYNTHETIC local-file index", () => {
  test("synthetic fixture: initialize, list the three tools, fetch an exact clause", async () => {
    const r = await session([
      { jsonrpc: "2.0", id: 1, method: "initialize", params: {} },
      { jsonrpc: "2.0", method: "notifications/initialized" },
      { jsonrpc: "2.0", id: 2, method: "tools/list" },
      { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "research_fetch", arguments: { doc_id: "synth-handbook-a", clause: "6.3" } } },
      { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "rule_search", arguments: { query: "seat depth widget" } } },
      { jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "nope", arguments: {} } },
      { jsonrpc: "2.0", id: 6, method: "bogus" },
    ])
    expect(r.map((x) => x.id)).toEqual([1, 2, 3, 4, 5, 6])
    expect(r[0].result.serverInfo.name).toBe("zeericks1-research")
    expect(r[1].result.tools.map((t: { name: string }) => t.name)).toEqual(["research_read", "research_page", "research_contents", "research_search", "rule_search", "research_fetch"])
    const fetched = JSON.parse(r[2].result.content[0].text)
    expect(fetched.found).toBe(true)
    expect(fetched.evidence[0].locator).toBe("p.2 §6.3")
    expect(JSON.parse(r[3].result.content[0].text).cards[0].limit.value).toBe(1.5)
    expect(r[4].result.isError).toBe(true)
    expect(r[5].error.code).toBe(-32601)
  })
})

describe("init", () => {
  const commands = ["books", "library", "explain", "guide", "ingest", "make", "package", "ready", "revise", "selftest", "setup", "spotcheck", "tasks"]
  test("creates the config, the agent, AGENTS.md and the workspace commands, and never overwrites", () => {
    const { dir } = synthWorkspace()
    const ws = join(dir, "ws")
    const first = initWorkspace(ws)
    const want = [".gitignore", ".opencode/agent/zeericks1.md", ".opencode/agent/zeericks1-generator.md", "AGENTS.md", "COMMANDS.md", "opencode.jsonc", "sources.example.json", "zeericks1.json", ...commands.map((c) => `.opencode/command/${c}.md`)]
    expect(first.made.map((p) => p.replaceAll("\\", "/")).sort()).toEqual(want.sort())
    for (const rel of first.made) expect(readFileSync(join(ws, rel), "utf8")).not.toMatch(/__RUN__|__ARGV__|__WORKSPACE__|__CLI__/)
    expect(initWorkspace(ws).made).toEqual([])
  })

  test("every entry point goes through the launcher, which exists", () => {
    const { dir } = synthWorkspace()
    const ws = join(dir, "ws")
    initWorkspace(ws)
    const cfg = readFileSync(join(ws, "opencode.jsonc"), "utf8")
    const launcher = /"node", "([^"]+zeericks1\.cjs)", "research", "serve"/.exec(cfg)?.[1]
    expect(launcher).toBeDefined()
    expect(existsSync(launcher!)).toBe(true)
    expect(/"command":\s*\[[^\]]*\]/.exec(cfg)![0]).not.toContain("bun")
    const agent = readFileSync(join(ws, ".opencode", "agent", "zeericks1.md"), "utf8")
    expect(agent).toContain(`node "${launcher}" make`)
    for (const c of commands) {
      const text = readFileSync(join(ws, ".opencode", "command", `${c}.md`), "utf8")
      expect(text.replaceAll("\r\n", "\n")).toMatch(/^---\n(?:.*\n)*?description: .+\n(?:.*\n)*?agent: zeericks1\n---/)
      expect(text).not.toContain("bun run")
    }
  })
})
