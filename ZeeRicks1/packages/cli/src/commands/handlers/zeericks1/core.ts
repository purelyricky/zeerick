import { Effect } from "effect"

/**
 * Every ZeeRicks1 command runs the one implementation in @zeericks1/core. The typed spec gives help and validation;
 * the core parses the same argv, so the TUI, headless and automation paths cannot drift apart.
 */
export const runCore = (command: string) =>
  Effect.promise(async () => {
    const { cli } = await import("@zeericks1/core")
    const at = process.argv.indexOf(command)
    const argv = process.argv.slice(at < 0 ? 2 : at)
    // OpenCode already owns a top-level `mcp` command, so the research tools are served as `research serve`.
    const code = await cli(argv[0] === "research" && argv[1] === "serve" ? ["mcp"] : argv)
    if (code !== 0) process.exit(code)
  })
