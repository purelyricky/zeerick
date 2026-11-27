import { createInterface } from "node:readline"
import type { Config } from "./config"
import { makeEmbedder } from "./research/embed"
import { makeStore } from "./research/store"
import { callTool, ResearchTools, TOOL_DEFS } from "./research/tools"

/**
 * Stdio MCP server exposing research_search, rule_search and research_fetch to OpenCode's agents. It is the same
 * ResearchTools the pipeline calls. OpenCode loads it from the `mcp` section of its config (see opencode.jsonc).
 */
export async function serveMcp(config: Config, input = process.stdin, output = process.stdout) {
  const tools = new ResearchTools(config, makeStore(config), makeEmbedder(config))
  const send = (msg: unknown) => output.write(JSON.stringify(msg) + "\n")
  const rl = createInterface({ input })
  for await (const line of rl) {
    if (!line.trim()) continue
    let req: { id?: number | string; method: string; params?: { name?: string; arguments?: Record<string, unknown> } }
    try {
      req = JSON.parse(line)
    } catch {
      send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "parse error" } })
      continue
    }
    if (req.id === undefined) continue // notifications need no reply
    try {
      if (req.method === "initialize")
        send({ jsonrpc: "2.0", id: req.id, result: { protocolVersion: "2024-11-05", capabilities: { tools: {} }, serverInfo: { name: "zeericks1-research", version: "0.1.0" } } })
      else if (req.method === "ping") send({ jsonrpc: "2.0", id: req.id, result: {} })
      else if (req.method === "tools/list") send({ jsonrpc: "2.0", id: req.id, result: { tools: TOOL_DEFS } })
      else if (req.method === "tools/call") {
        try {
          const out = await callTool(tools, req.params?.name ?? "", req.params?.arguments ?? {})
          const { images, ...rest } = out as { images?: { mimeType: string; data: string }[] }
          const content = [{ type: "text", text: JSON.stringify(rest, null, 2) }, ...(images ?? []).map((i) => ({ type: "image", ...i }))]
          send({ jsonrpc: "2.0", id: req.id, result: { content } })
        } catch (e) {
          send({ jsonrpc: "2.0", id: req.id, result: { isError: true, content: [{ type: "text", text: (e as Error).message }] } })
        }
      } else send({ jsonrpc: "2.0", id: req.id, error: { code: -32601, message: `method not found: ${req.method}` } })
    } catch (e) {
      send({ jsonrpc: "2.0", id: req.id, error: { code: -32603, message: (e as Error).message } })
    }
  }
}
