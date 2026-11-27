import { describe, expect, test } from "bun:test"
import { selectableIndex, slashMenuRows } from "../../src/prompt/slash-menu"

const rows = (names: string[]) =>
  slashMenuRows(names.map((name) => ({ name }))).map((row) => ("header" in row ? `# ${row.header}` : row.item.name))

describe("slashMenuRows", () => {
  test("puts the task commands first, in working order, under headings", () => {
    expect(rows(["agents", "exit", "package", "make", "review", "ready", "diff", "intake", "tasks", "cd"])).toEqual([
      "# Make a task",
      "make",
      "intake",
      "# Review and ship",
      "tasks",
      "review",
      "package",
      "# Setup",
      "ready",
      "# Model and sign-in",
      "agents",
      "# Session",
      "exit",
      "# Other",
      "cd",
      "diff",
    ])
  })

  test("lists every command once, keeps near-duplicates for search only, and skips empty groups", () => {
    expect(rows(["new", "clear"])).toEqual(["# Session", "new"])
    expect(rows([])).toEqual([])
  })
})

describe("selectableIndex", () => {
  const list = [{ header: true }, {}, {}, { header: true }, {}]

  test("skips headings in both directions and wraps", () => {
    expect(selectableIndex(list, 0, 1)).toBe(1)
    expect(selectableIndex(list, 3, 1)).toBe(4)
    expect(selectableIndex(list, 3, -1)).toBe(2)
    expect(selectableIndex(list, 5, 1)).toBe(1)
    expect(selectableIndex(list, 0, -1)).toBe(4)
    expect(selectableIndex([], 0, 1)).toBe(0)
  })
})
