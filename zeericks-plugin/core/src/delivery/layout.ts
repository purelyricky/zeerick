import { copyFileSync, mkdirSync } from "node:fs"
import { dirname, join } from "node:path"
import { listFiles, uploadFiles } from "./package"

/**
 * submit/<task>/ holds what is uploaded or pasted and nothing else, one folder per builder screen. File names inside
 * are the platform's own, so they can be dragged in as they are.
 */
const MAP: [string, string][] = [
  ["environment/data/task/", "3-task-files/"],
  ["hooks/", "3-hooks/"],
  ["title.txt", "4-prompt/title.txt"],
  ["agent/", "4-prompt/"],
  ["references/steps.md", "5.1-steps/steps.md"],
  ["references/gold.py", "5.2-correct-answer/gold.py"],
  ["references/naive_", "5.3-common-mistakes/naive_"],
  ["verifier/", "5.4-verifier/"],
]

export function toSubmit(path: string): string | undefined {
  const hit = MAP.find(([from]) => path.startsWith(from))
  return hit && hit[1] + path.slice(hit[0].length)
}

export function fromSubmit(path: string): string | undefined {
  if (path === "4-prompt/title.txt") return "title.txt"
  const hit = MAP.find(([, to]) => to !== "4-prompt/title.txt" && path.startsWith(to))
  return hit && hit[0] + path.slice(hit[1].length)
}

const copy = (from: string, to: string) => {
  mkdirSync(dirname(to), { recursive: true })
  copyFileSync(from, to)
}

/** Writes the package's upload files into the submit layout. */
export function pack(packageDir: string, submitDir: string) {
  for (const f of uploadFiles(packageDir)) copy(join(packageDir, f), join(submitDir, toSubmit(f)!))
}

/** The reverse, for checking a folder a person has edited. The studio's own helper files are left out. */
export function unpack(submitDir: string, packageDir: string) {
  for (const f of listFiles(submitDir).files) {
    const to = fromSubmit(f)
    if (to && uploaded(to)) copy(join(submitDir, f), join(packageDir, to))
  }
}

const uploaded = (path: string) => toSubmit(path) !== undefined && !/(^|\/)paste-one-step-per-line\.txt$/.test(path)
