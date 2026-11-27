import { join, relative, sep } from "node:path"
import { bookDir } from "../books/books"
import { paths, type Config } from "../config"
import { atomicWrite } from "../util"
import type { RuleCard } from "./types"

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

/** A page that puts each sampled rule card beside the printed page it came from, for the operator's spot check. */
export function spotCheckSheet(config: Config, cards: RuleCard[]) {
  const file = join(paths(config).index, "spot-check.html")
  const rows = cards.map((c, i) => {
    const page = /^p\.(\d+)/.exec(c.locator)?.[1]
    const picture = page ? relative(paths(config).index, join(bookDir(config, { doc_id: c.source_id }), "pages", `p${page.padStart(4, "0")}.jpg`)).split(sep).join("/") : ""
    return `<section><div><h2>${i + 1}. ${esc(c.source_id)} ${esc(c.edition)}, ${esc(c.locator.replace(/<[^>]*>/g, ""))}</h2>
<p><b>${esc(c.english ?? c.rule_text)}</b></p>${c.english ? `<p>Original: ${esc(c.rule_text)}</p>` : ""}
<p>When: ${esc(c.condition)}</p><p>Limit: ${esc(c.limit ? `${c.limit.relation} ${c.limit.value ?? "(table)"} ${c.limit.unit}` : (c.formula ?? "none"))}</p>
<p><code>${esc(c.id)}</code></p><label><input type="checkbox"> wrong</label></div>${picture ? `<a href="${picture}"><img src="${picture}" loading="lazy"></a>` : "<p>no page picture</p>"}</section>`
  })
  atomicWrite(file, `<!doctype html><meta charset="utf-8"><title>Spot check</title>
<style>body{font:15px/1.5 system-ui;margin:24px;background:#fff;color:#111}section{display:flex;gap:24px;border-top:1px solid #ccc;padding:24px 0}section>div{width:40%;position:sticky;top:0;align-self:flex-start}img{width:100%;max-width:720px;border:1px solid #ddd}h2{font-size:16px}</style>
<h1>Spot check: ${cards.length} rule cards</h1><p>For each card, compare the rule and its number with the page. Tick the wrong ones, count them, then run <code>research spot-check --record ${cards.length} WRONG</code>.</p>
${rows.join("\n")}\n`)
  return file
}
