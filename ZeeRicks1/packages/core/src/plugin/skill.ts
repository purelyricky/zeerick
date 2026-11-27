/// <reference path="../markdown.d.ts" />

export * as SkillPlugin from "./skill.js"

import { define } from "@opencode/plugin/effect/plugin"
import { Effect } from "effect"
import { AbsolutePath } from "../schema.js"
import { Skill } from "../skill.js"
import { Flag } from "../flag.js"
import opencodeContent from "./skill/opencode.md" with { type: "text" }
import apiContent from "./skill/opencode-api.md" with { type: "text" }
import { files as apiFiles } from "./skill/opencode/api.js"

export const OpencodeContent = opencodeContent

export const OpencodeDescription =
  "Use this skill for questions about how ZeeRicks1 is configured and extended: agents, commands, skills, tools, permissions, MCP servers, providers, models, themes, keybinds, plugins, the CLI and the TUI. For the CAD task workflow itself (make a task, the pipeline, the workspace folders and rules), read the workspace AGENTS.md instead."

export const Plugin = define({
  id: "opencode.skill",
  effect: Effect.fn(function* (ctx) {
    const api = yield* Flag.enabled("opencode_api")
    const skills = yield* Skill.Service
    // Skill.Service rather than ctx.skill, whose editor can't add a skill's files.
    yield* skills.transform((editor) => {
      editor.add(
        Skill.Info.make({
          id: Skill.ID.make("opencode"),
          name: Skill.Name.make("ZeeRicks1"),
          description: OpencodeDescription,
          path: AbsolutePath.make("skill://opencode/SKILL.md"),
          // With opencode:// fetch, its API section points there instead of the `opencode api` command.
          content: api ? OpencodeContent.replace(/## \[API\][^]*?(?=## \[Client\])/, `${apiContent}\n`) : OpencodeContent,
        }),
        api ? apiFiles : undefined,
      )
    })
  }),
})
