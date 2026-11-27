/**
 * Order of the "/" menu before anything is typed: the task-authoring commands first, under headings, then the rest.
 * Typing searches every command, including aliases and the ones kept out of this list.
 */
const GROUPS: readonly (readonly [string, readonly string[]])[] = [
  ["Make a task", ["make", "intake", "revise"]],
  ["Review and ship", ["tasks", "explain", "review", "package"]],
  ["Library", ["library", "books", "ingest", "spotcheck"]],
  ["Setup", ["ready", "selftest", "init"]],
  ["Help", ["guide", "help"]],
  ["Model and sign-in", ["connect", "models", "variants", "speed", "agents", "mcps"]],
  ["Session", ["new", "sessions", "open", "compact", "rename", "fork", "undo", "redo", "timeline", "copy", "export", "btw", "exit"]],
]

const OTHER = "Other"

/** Near-duplicates of a listed command (/clear is /new that also closes tabs). Found by typing, not listed. */
const SEARCH_ONLY = new Set(["clear"])

export type SlashRow<T> = { header: string } | { item: T }

export function slashMenuRows<T extends { name: string }>(items: readonly T[]): SlashRow<T>[] {
  const listed = items.filter((item) => !SEARCH_ONLY.has(item.name))
  const grouped = new Set(GROUPS.flatMap(([, names]) => names))
  const sections = [
    ...GROUPS.map(([title, names]) => ({
      title,
      items: names.flatMap((name) => listed.filter((item) => item.name === name)),
    })),
    {
      title: OTHER,
      items: listed.filter((item) => !grouped.has(item.name)).sort((a, b) => a.name.localeCompare(b.name)),
    },
  ]
  return sections.flatMap((section) =>
    section.items.length === 0 ? [] : [{ header: section.title }, ...section.items.map((item) => ({ item }))],
  )
}

/** The nearest selectable row from `index`, walking in `direction` and wrapping. */
export function selectableIndex(rows: readonly { header?: boolean }[], index: number, direction: 1 | -1) {
  for (let step = 0; step < rows.length; step++) {
    const next = (((index + step * direction) % rows.length) + rows.length) % rows.length
    if (!rows[next]?.header) return next
  }
  return 0
}
