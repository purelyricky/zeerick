# Operator decisions and deferred checks

> **Testing and handover:** VERIFICATION.md and AUTHORING-QUALITY.md replace anything here about testing or submitting. The team runs tasks online by hand; ZeeRicks1 runs no model trials.

This file overrides anything elsewhere in the bundle that says otherwise. A later AI session reads it first, runs the checks below, and updates the status.

## Decisions by the operator

1. **Source rights.** The operator bought the books and holds written consent from the rights owners. ZeeRicks1 does not gate on rights: no rights tiers, no consent check, no blocked sources. A manifest may carry an optional `consent_ref` field (a path or note) for the operator's own records. ZeeRicks1 never verifies it.
2. **Not provided yet:** the book and standards files, Docker (or a local FreeCAD), and the TypeSafe (Jev) API key. Build everything anyway. Do not wait for these and do not fake them.

## What the build does while an input is missing

| Input | Build now | Test now | Status marker |
|---|---|---|---|
| FreeCAD runner (Docker or local) | Write `run_freecad(script, args, timeout)` and both runners | Unit tests against a fake runner that returns canned results. No real geometry is built | `freecad: pending` |
| Jev | Write the adapter (`choice`, `score`, `rank`) from docs.typesafe.ai. Fallback path when unavailable | Tests with recorded or hand-written response fixtures that match the documented schema. Say in the test name that they are fixtures | `jev: pending` |
| Corpus and vector store | Write ingestion, `rule_search`, `research_search`, `research_fetch`, rule-card extraction | Qdrant in-memory mode with a tiny synthetic fixture, labelled synthetic | `research: pending` |
| First real `make` | Write all seven stages | Run `make` as far as it can go. It must stop cleanly at the first missing capability and print which one (for example `stage 3 blocked: freecad runner unavailable`). It must not produce a package from fake geometry | `make: pending` |

`zeericks1 doctor` and `zeericks1 status` print each marker as `pending`, `verified` or `failed`, with the time and the command that set it. Markers live in `status/deferred.json`. Only a passing selftest may set `verified`. Never set it by hand or from a fixture test.

## Checks to run later (a later AI session does these, in this order)

1. **FreeCAD.** Operator installs Docker Desktop (or FreeCAD 1.1.4) and sets `freecad_runner`. Run `zeericks1 selftest freecad`. It must: build a box, save it as `.FCStd`, reopen it, count visible solids, read a STEP back, and time a trivial grade. For Docker, pull `ghcr.io/talentrator/dop-desktop:freecad-1.1` and record the digest. Check that `freecadcmd --version` reports 1.1.4. Also confirm what the saved file marks as visible, and confirm no macros run on open.
2. **Jev.** Operator sets `TYPESAFE_API_KEY`. Run `zeericks1 selftest jev`. It must send one synthetic request, validate the response against the documented schema, map IDs and value ranges, and record latency and the error behaviour. Pin an explicit model ID. If the live interface differs from what the adapter assumed, fix the adapter and update the fixtures.
3. **Corpus.** Operator places the books and standards under the path in the manifest. Run `zeericks1 research ingest --manifest sources.json`, then `zeericks1 selftest research`. It must ingest twice without duplicates, return the right page and edition for ten known clauses, and flag uncertain numeric tables for a page check. Spot-check twenty extracted rule cards against their pages and record the error rate before trusting any scored limit.
4. **First real task.** With 1 to 3 verified, run `zeericks1 make`. Read the resulting `evidence/` folder, confirm every scored number traces to a retrieved source, then follow `README-upload.md` on the platform.
5. **Platform unknowns.** The first upload settles whether `gold.py` can build the part, scene and `rules.json` in the grader image, and how the steps screen takes pasted text. Record the answers in platform.md.

## Rules for the later session

- Run each selftest. Do not infer a result from fixture tests.
- If a selftest fails, fix the code and rerun. Report what failed and what you changed.
- Do not claim platform acceptance. Only the platform's Verify and Run decide that.
